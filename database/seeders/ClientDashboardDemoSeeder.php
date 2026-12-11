<?php

namespace Database\Seeders;

use App\Models\Commission;
use App\Services\BookingReferenceGenerator;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Demo history for the client@gmail.com account, so every client dashboard
 * has data and they all agree with each other:
 *
 *   - Vehicle Rental Dashboard  (land / air / sea bookings)
 *   - Ticket Booking Dashboard  (bus / train tickets, flight requests)
 *   - Warehouse Dashboard       (warehouse bookings, likes)
 *   - Courier Booking Dashboard (shipments, contacts, packages, tracking)
 *   - Main client dashboard     (aggregates all of the above)
 *   - Wallet                    (top-ups, wallet payments and refunds)
 *
 * Every booking has a matching payment row, wallet-paid bookings
 * have a matching wallet debit, refunds have a matching wallet credit,
 * the wallet balance equals the sum of its transactions, booked seats come
 * off the schedule's available_seats, and paid bookings earn the vendor
 * commission just as VendorBookingTallySeeder does.
 *
 * Dates are spread over the last ~5 months, so the 6-month trend charts
 * are filled in. Some bookings are upcoming, and a few are awaiting payment
 * so "Action required" / "Pay now" have something to show.
 *
 * Runs once: the first wallet top-up's gateway_order_id is the marker.
 * Everything is written in one transaction, so a failure leaves nothing
 * half-seeded. Uses the query builder so observers (emails/notifications)
 * do not fire.
 */
class ClientDashboardDemoSeeder extends Seeder
{
    private const CLIENT_EMAIL = 'client@gmail.com';
    private const MARKER = 'DEMO-CLIENT-TOPUP-1';

    private const COMMISSIONS = [
        'vehicle' => [10, 'Vehicle Bookings'],
        'ticket' => [5, 'Bus & train tickets'],
        'warehouse' => [8, 'Warehouse Bookings'],
        'courier' => [7, 'Courier Service'],
        'freight' => [6, 'Freight Service'],
    ];

    private object $client;
    private Carbon $now;

    /** Wallet movements collected while seeding, applied in date order at the end. */
    private array $walletEvents = [];

    /** Counts for the summary line. */
    private array $made = [];

    public function run(): void
    {
        $client = DB::table('users')->where('email', self::CLIENT_EMAIL)->first();
        if (! $client) {
            $this->command?->warn('client@gmail.com not found. Run DemoUsersSeeder first.');
            return;
        }
        $this->client = $client;
        $this->now = now();

        $walletId = DB::table('wallets')->where('user_id', $client->id)->value('id');
        if ($walletId && DB::table('wallet_transactions')->where('wallet_id', $walletId)->where('gateway_order_id', self::MARKER)->exists()) {
            $this->command?->info('Client dashboard demo data already seeded, skipping.');
            return;
        }

        $this->ensurePrerequisites();

        DB::transaction(function () {
            $this->seedVehicleBookings();
            $this->seedBusTickets();
            $this->seedTrainTickets();
            $this->seedFlightRequests();
            $this->seedWarehouseBookings();
            $this->seedCourierShipments();
            $this->seedWallet();
        });

        $this->command?->info('Client dashboard demo data for ' . self::CLIENT_EMAIL . ': ' . collect($this->made)->map(fn ($n, $k) => "$k=$n")->implode(', '));
    }

    /**
     * The bookings point at real vehicles, schedules and warehouse units. Seed
     * the fleet with the project's own (idempotent) seeders when it is missing,
     * as happens when only the user seeders have been run.
     */
    private function ensurePrerequisites(): void
    {
        $empty = fn (string $table) => DB::table($table)->doesntExist();

        $steps = [
            ['vehicle_categories', VehicleCategorySeeder::class],
            ['vehicles', VehicleSeeder::class],
            ['bus_stations', BusStationSeeder::class],
            ['buses', BusSeeder::class],
            ['bus_schedules', BusScheduleSeeder::class],
            ['train_stations', TrainStationSeeder::class],
            ['trains', TrainSeeder::class],
            ['train_schedules', TrainScheduleSeeder::class],
            ['location_cities', LocationDataSeeder::class],
            ['warehouse_units', WarehouseUnitSeeder::class],
            // ServiceCategorySeeder uses create(), so only on an empty table.
            ['service_categories', ServiceCategorySeeder::class],
        ];
        foreach ($steps as [$table, $seeder]) {
            if ($empty($table)) {
                $this->call($seeder);
            }
        }

        // Approved courier registration for vendor@example.com (idempotent).
        $this->call(CourierDemoVendorSeeder::class);

        foreach (self::COMMISSIONS as $type => [$pct, $desc]) {
            Commission::firstOrCreate(
                ['service_type' => $type],
                ['commission_percentage' => $pct, 'description' => $desc, 'is_active' => true]
            );
        }
    }

    // ------------------------------------------------------------------
    // Vehicles (land / air / sea)
    // ------------------------------------------------------------------

    private function seedVehicleBookings(): void
    {
        $kinds = [
            'land' => ['table' => 'bookings', 'prefix' => 'booking', 'fk' => 'booking_id', 'ref' => fn () => BookingReferenceGenerator::forVehicle()],
            'air' => ['table' => 'air_vehicle_bookings', 'prefix' => 'air_vehicle_booking', 'fk' => 'air_vehicle_booking_id', 'ref' => fn () => BookingReferenceGenerator::forAirVehicle()],
            'sea' => ['table' => 'sea_vehicle_bookings', 'prefix' => 'sea_vehicle_booking', 'fk' => 'sea_vehicle_booking_id', 'ref' => fn () => BookingReferenceGenerator::forSeaVehicle()],
        ];

        // [type, created days ago, pickup in N days (negative = past), rental days, status, payment status]
        // Vehicles are priced in USD, so they are paid by card (the wallet is LKR).
        $plan = [
            ['land', 148, -145, 3, 'completed', 'paid'],
            ['land', 96, -92, 2, 'completed', 'paid'],
            ['land', 58, -50, 4, 'cancelled', 'paid'],
            ['land', 12, 5, 3, 'confirmed', 'paid'],
            ['land', 1, 12, 2, 'pending', 'pending'],
            ['air', 118, -112, 1, 'completed', 'paid'],
            ['air', 20, 18, 1, 'confirmed', 'paid'],
            ['sea', 40, -34, 2, 'completed', 'paid'],
            ['sea', 3, 9, 1, 'pending', 'failed'],
        ];

        $routes = [['Colombo', 'Galle'], ['Colombo', 'Kandy'], ['Negombo', 'Colombo'], ['Kandy', 'Nuwara Eliya'], ['Galle', 'Matara']];
        $used = [];

        foreach ($plan as $i => [$type, $createdAgo, $pickupIn, $days, $status, $payStatus]) {
            $cfg = $kinds[$type];
            $vehicles = DB::table('vehicles')->where('type', $type)->where('status', 'active')
                ->where('approval_status', 'approved')->whereNull('deleted_at')->orderBy('id')->get();
            if ($vehicles->isEmpty()) {
                $this->command?->warn("No approved $type vehicles, skipping $type bookings.");
                continue;
            }
            $n = $used[$type] = ($used[$type] ?? -1) + 1;
            $v = $vehicles[$n % $vehicles->count()];

            $created = $this->now->copy()->subDays($createdAgo)->setTime(10, 15);
            $pickup = $this->now->copy()->addDays($pickupIn)->setTime(9, 0);
            $price = (float) $v->rental_price_per_day;
            $total = round($price * $days, 2);
            [$from, $to] = $routes[$i % count($routes)];

            $row = [
                'booking_reference' => ($cfg['ref'])(),
                'tracking_pin' => $this->pin(),
                'client_id' => $this->client->id,
                'vehicle_id' => $v->id,
                'status' => $status,
                'price_per_day' => $price,
                'rental_days' => $days,
                'addons_total' => 0,
                'subtotal' => $total,
                'deposit_amount' => $v->deposit_amount,
                'advance_amount' => $v->advance_payment_amount,
                'total_amount' => $total,
                'currency' => $v->currency,
                'addons_snapshot' => json_encode([]),
                'vehicle_snapshot' => json_encode(['model' => $v->model, 'manufacturer' => $v->manufacturer, 'registration_number' => $v->registration_number]),
                'notes' => 'Demo booking',
                'created_at' => $created,
                'updated_at' => $status === 'completed' ? $pickup->copy()->addDays($days) : $created,
            ];
            if ($status === 'cancelled') {
                $fee = round($total * 0.1, 2);
                $row += [
                    'cancelled_at' => $created->copy()->addDays(3),
                    'cancellation_reason' => 'Change of travel plans',
                    'cancelled_by' => 'client',
                    'cancellation_fee' => $fee,
                    'refund_amount' => $total - $fee,
                ];
            }
            $bookingId = DB::table($cfg['table'])->insertGetId($row);
            $fk = $cfg['fk'];

            DB::table("{$cfg['prefix']}_schedules")->insert([
                $fk => $bookingId,
                'pickup_at' => $pickup,
                'pickup_location' => $from,
                'dropoff_at' => $pickup->copy()->addDays($days),
                'dropoff_location' => $to,
                'created_at' => $created,
                'updated_at' => $created,
            ]);

            [$first, $last] = $this->clientName();
            DB::table("{$cfg['prefix']}_customers")->insert([
                $fk => $bookingId,
                'first_name' => $first,
                'last_name' => $last,
                'email' => $this->client->email,
                'phone' => $this->clientPhone(),
                'country_code' => 'lk',
                'city' => 'Colombo',
                'zip_code' => '00300',
                'age' => 32,
                'created_at' => $created,
                'updated_at' => $created,
            ]);

            // Card through Payments.lk, the same shape ClientBookingController writes.
            $paid = $payStatus === 'paid';
            $paymentId = DB::table("{$cfg['prefix']}_payments")->insertGetId([
                $fk => $bookingId,
                'method' => 'Card',
                'option' => 'full',
                'amount_paid' => $total,
                'status' => $payStatus,
                'provider' => 'paymentslk',
                'gateway_order_id' => 'DEMO-' . strtoupper($type) . '-' . $bookingId,
                'gateway_status' => $paid ? 'SUCCESS' : ($payStatus === 'failed' ? 'FAILED' : null),
                'initiated_at' => $created,
                'paid_at' => $paid ? $created->copy()->addMinutes(4) : null,
                'failed_at' => $payStatus === 'failed' ? $created->copy()->addMinutes(4) : null,
                'failure_reason' => $payStatus === 'failed' ? 'Card declined by issuer' : null,
                'tx_reference' => $paid ? 'TXN-DEMO-' . strtoupper($type) . '-' . $bookingId : null,
                'created_at' => $created,
                'updated_at' => $created,
            ]);

            if ($paid && $status !== 'cancelled') {
                $this->earning($type, 'vehicle', $bookingId, $paymentId, "{$cfg['prefix']}_payments", $total, $v->provider_id, $created);
            }
            $this->count("{$type}_vehicle");
        }
    }

    // ------------------------------------------------------------------
    // Bus & train tickets, flight requests
    // ------------------------------------------------------------------

    private function seedBusTickets(): void
    {
        // [days from today (negative = past trip), created days ago, status, seats, pay: card|wallet|card_pending]
        $plan = [
            [-128, 130, 'completed', 2, 'card'],
            [-52, 55, 'completed', 1, 'wallet'],
            [8, 25, 'cancelled', 2, 'wallet'],
            [3, 6, 'confirmed', 2, 'wallet'],
            [6, 0, 'pending', 1, 'card_pending'],
        ];

        foreach ($plan as $i => [$dayOffset, $createdAgo, $status, $seats, $pay]) {
            $schedule = $this->scheduleFor('bus_schedules', 'bus_id', $dayOffset, $i, 'completed');
            if (! $schedule) {
                $this->command?->warn('No bus schedules available, skipping bus tickets.');
                return;
            }
            $bus = DB::table('buses')->find($schedule->bus_id);
            $created = $this->ticketCreatedAt($createdAgo, $dayOffset);
            $amount = round((float) $schedule->price * $seats, 2);
            $seatNumbers = $this->freeSeats('bus_bookings', 'bus_schedule_id', $schedule->id, $seats, fn ($n) => (string) $n);

            $row = [
                'user_id' => $this->client->id,
                'bus_schedule_id' => $schedule->id,
                'passenger_name' => $this->client->name,
                'passenger_email' => $this->client->email,
                'passenger_phone' => $this->clientPhone(),
                'seat_numbers' => json_encode($seatNumbers),
                'passenger_count' => $seats,
                'total_price' => $amount,
                'booking_reference' => BookingReferenceGenerator::forBus(),
                'tracking_pin' => $this->pin(),
                'trip_type' => 'one_way',
                'leg' => 'outbound',
                'status' => $status,
                'payment_status' => $pay === 'card_pending' ? 'pending' : ($status === 'cancelled' ? 'refunded' : 'paid'),
                'booking_date' => $created,
                // Real holds last 15 minutes; a day keeps the demo "Pay now" usable.
                'expires_at' => $pay === 'card_pending' ? $this->now->copy()->addDay() : null,
                'created_at' => $created,
                'updated_at' => $created,
            ];
            if ($status === 'cancelled') {
                $fee = round($amount * 0.2, 2);
                $row += ['cancelled_at' => $created->copy()->addDays(4), 'cancellation_reason' => 'Travel date changed', 'cancellation_fee' => $fee, 'refund_amount' => $amount - $fee];
            }
            $bookingId = DB::table('bus_bookings')->insertGetId($row);

            $paymentId = $this->ticketPayment('bus_booking_payments', 'bus_booking_id', $bookingId, $amount, $pay, $created, 'BUS');
            if ($pay === 'wallet') {
                $this->walletDebit($created, $amount, 'Bus booking #' . $row['booking_reference'], 'BusBooking', $bookingId, 'bus_booking_payments', $paymentId);
            }
            if ($status === 'cancelled') {
                $this->walletCredit($row['cancelled_at'], $row['refund_amount'], 'refund', 'Refund for bus booking #' . $row['booking_reference'], 'BusBooking', $bookingId);
            } else {
                DB::table('bus_schedules')->where('id', $schedule->id)->decrement('available_seats', $seats);
                if ($pay !== 'card_pending') {
                    $this->earning('bus', 'ticket', $bookingId, $paymentId, 'bus_booking_payments', $amount, $bus->vendor_id ?? null, $created);
                }
            }
            $this->count('bus');
        }
    }

    private function seedTrainTickets(): void
    {
        // train_bookings.status has no 'completed': a travelled ticket stays 'confirmed'.
        $plan = [
            [-98, 100, 'confirmed', 2, 'card'],
            [-30, 33, 'confirmed', 1, 'wallet'],
            [4, 9, 'confirmed', 1, 'wallet'],
            [7, 1, 'pending', 2, 'card_pending'],
        ];

        foreach ($plan as $i => [$dayOffset, $createdAgo, $status, $seats, $pay]) {
            $schedule = $this->scheduleFor('train_schedules', 'train_id', $dayOffset, $i, 'active');
            if (! $schedule) {
                $this->command?->warn('No train schedules available, skipping train tickets.');
                return;
            }
            $train = DB::table('trains')->find($schedule->train_id);
            $created = $this->ticketCreatedAt($createdAgo, $dayOffset);
            $amount = round((float) $schedule->price * $seats, 2);
            $seatNumbers = $this->freeSeats('train_bookings', 'train_schedule_id', $schedule->id, $seats, fn ($n) => 'C' . $n);

            $row = [
                'user_id' => $this->client->id,
                'train_schedule_id' => $schedule->id,
                'passenger_name' => $this->client->name,
                'passenger_email' => $this->client->email,
                'passenger_phone' => $this->clientPhone(),
                'adults' => $seats,
                'children' => 0,
                'infants' => 0,
                'total_passengers' => $seats,
                'seat_numbers' => json_encode($seatNumbers),
                'total_amount' => $amount,
                'booking_reference' => BookingReferenceGenerator::forTrain(),
                'tracking_pin' => $this->pin(),
                'trip_type' => 'one_way',
                'leg' => 'outbound',
                'status' => $status,
                'payment_status' => $pay === 'card_pending' ? 'pending' : 'paid',
                'expires_at' => $pay === 'card_pending' ? $this->now->copy()->addDay() : null,
                'passenger_class' => $train->class_type ?? null,
                'created_at' => $created,
                'updated_at' => $created,
            ];
            $bookingId = DB::table('train_bookings')->insertGetId($row);

            $paymentId = $this->ticketPayment('train_booking_payments', 'train_booking_id', $bookingId, $amount, $pay, $created, 'TRN');
            if ($pay === 'wallet') {
                $this->walletDebit($created, $amount, 'Train booking #' . $row['booking_reference'], 'TrainBooking', $bookingId, 'train_booking_payments', $paymentId);
            }
            DB::table('train_schedules')->where('id', $schedule->id)->decrement('available_seats', $seats);
            if ($pay !== 'card_pending') {
                $this->earning('train', 'ticket', $bookingId, $paymentId, 'train_booking_payments', $amount, $train->vendor_id ?? null, $created);
            }
            $this->count('train');
        }
    }

    /** Flights are quote requests (no amount), handled by the vendor offline. */
    private function seedFlightRequests(): void
    {
        $plan = [
            // [created days ago, departs in N days, return after N days|null, status, subject, from, to]
            [80, -66, 6, 'confirmed', 'Business trip to Singapore', 'CMB - Bandaranaike International Airport', 'SIN - Singapore Changi Airport'],
            [45, -20, null, 'cancelled', 'Conference in Dubai', 'CMB - Bandaranaike International Airport', 'DXB - Dubai International Airport'],
            [10, 30, 7, 'confirmed', 'Family holiday to the Maldives', 'CMB - Bandaranaike International Airport', 'MLE - Velana International Airport'],
            [2, 45, null, 'pending', 'One way to Chennai', 'CMB - Bandaranaike International Airport', 'MAA - Chennai International Airport'],
        ];

        foreach ($plan as [$createdAgo, $departIn, $returnAfter, $status, $subject, $from, $to]) {
            $created = $this->now->copy()->subDays($createdAgo)->setTime(14, 30);
            $depart = $this->now->copy()->addDays($departIn)->startOfDay();
            $row = [
                'booking_reference' => BookingReferenceGenerator::forFlight(),
                'user_id' => $this->client->id,
                'name' => $this->client->name,
                'email' => $this->client->email,
                'phone' => $this->clientPhone(),
                'subject' => $subject,
                'special_requests' => 'Window seat preferred',
                'trip_type' => $returnAfter ? 'return' : 'oneway',
                'departure_date' => $depart->toDateString(),
                'return_date' => $returnAfter ? $depart->copy()->addDays($returnAfter)->toDateString() : null,
                'departure_airport' => $from,
                'arriving_airport' => $to,
                'status' => $status,
                'created_at' => $created,
                'updated_at' => $created,
            ];
            if ($status === 'cancelled') {
                $row += ['cancelled_at' => $created->copy()->addDays(5), 'cancellation_reason' => 'Conference postponed'];
            }
            DB::table('flight_bookings')->insert($row);
            $this->count('flight');
        }
    }

    // ------------------------------------------------------------------
    // Warehouse
    // ------------------------------------------------------------------

    private function seedWarehouseBookings(): void
    {
        $units = DB::table('warehouse_units as w')
            ->whereExists(fn ($q) => $q->select(DB::raw(1))->from('warehouse_approvals as a')
                ->whereColumn('a.warehouse_unit_id', 'w.id')->where('a.status', 'approved'))
            ->where('w.is_active', true)->orderBy('w.id')->select('w.*')->get();
        if ($units->isEmpty()) {
            $this->command?->warn('No approved warehouse units, skipping warehouse bookings.');
            return;
        }

        // [created days ago, starts in N days (negative = past), months, status, method, payment status]
        $plan = [
            [150, -145, 3, 'completed', 'Card', 'paid'],
            [80, -75, 3, 'confirmed', 'Wallet', 'paid'],   // ends in ~2 weeks: "expiring soon"
            [50, 20, 2, 'cancelled', 'Wallet', 'paid'],    // cancelled before move-in, 50% refund
            [7, 10, 6, 'confirmed', 'Card', 'paid'],       // upcoming move-in
            [2, 15, 2, 'pending', 'Card', 'pending'],      // awaiting card payment
        ];
        $goods = ['Electronics', 'Garments', 'Packaged food', 'Furniture', 'Spare parts'];

        foreach ($plan as $i => [$createdAgo, $startIn, $months, $status, $method, $payStatus]) {
            $unit = $units[$i % $units->count()];
            $created = $this->now->copy()->subDays($createdAgo)->setTime(11, 0);
            $start = $this->now->copy()->addDays($startIn)->startOfDay();
            $rate = (float) ($unit->monthly_rate ?: $unit->base_price);
            $total = round($rate * $months, 2);
            $tax = round($total * (float) $unit->tax_rate / 100, 2);
            $deposit = (float) $unit->security_deposit;
            $setup = (float) $unit->setup_fee;
            $final = round($total + $tax + $deposit + $setup, 2);
            $paid = $payStatus === 'paid';
            $paidAt = $created->copy()->addMinutes(5);

            $row = [
                'user_id' => $this->client->id,
                'warehouse_unit_id' => $unit->id,
                'booking_reference' => BookingReferenceGenerator::forWarehouse(),
                'tracking_pin' => $this->pin(),
                'status' => $status,
                'confirmed_at' => $paid ? $paidAt : null,
                'company_name' => 'Client Trading (Pvt) Ltd',
                'contact_person' => $this->client->name,
                'phone' => $this->clientPhone(),
                'email' => $this->client->email,
                'company_address' => '45 Galle Road, Colombo 03',
                'postal_code' => '00300',
                'storage_type' => 'dry',
                'required_space' => 500 + 250 * $i,
                'storage_unit' => 'sq_ft',
                'goods_type' => $goods[$i % count($goods)],
                'goods_description' => $goods[$i % count($goods)] . ' on pallets',
                'quantity' => 20 + 10 * $i,
                'start_date' => $start->toDateString(),
                'end_date' => $start->copy()->addMonths($months)->toDateString(),
                'duration_months' => $months,
                'monthly_rate' => $rate,
                'security_deposit' => $deposit,
                'setup_fee' => $setup,
                'add_ons_cost' => 0,
                'total_amount' => $total,
                'tax_amount' => $tax,
                'final_amount' => $final,
                'payment_method' => $method,
                'payment_option' => 'full',
                'payment_status' => $payStatus,
                'provider' => $method === 'Wallet' ? 'wallet' : 'paymentslk',
                'gateway_order_id' => $method === 'Card' ? 'DEMO-WHS-' . ($i + 1) . '-' . $created->format('ymd') : null,
                'gateway_status' => $paid ? ($method === 'Wallet' ? 'wallet' : 'SUCCESS') : null,
                'initiated_at' => $method === 'Card' ? $created : null,
                'payment_date' => $paid ? $paidAt : null,
                'transaction_reference' => $paid && $method === 'Card' ? 'TXN-DEMO-WHS-' . ($i + 1) : null,
                'terms_accepted' => true,
                'insurance_required' => $i % 2 === 0,
                'notes' => 'Demo booking',
                'created_at' => $created,
                'updated_at' => $created,
            ];

            if ($status === 'cancelled') {
                $cancelledAt = $created->copy()->addDays(5);
                $refund = round($final * 0.5, 2);
                $row += ['cancelled_at' => $cancelledAt, 'cancelled_by' => 'client', 'refund_percentage' => 50, 'refund_amount' => $refund];
            }

            $bookingId = DB::table('warehouse_bookings')->insertGetId($row);

            if ($method === 'Wallet' && $paid) {
                // WarehouseBookingController stores the wallet tx id as transaction_reference.
                $this->walletEvents[] = [
                    'at' => $paidAt, 'type' => 'payment', 'amount' => -$final,
                    'description' => 'Warehouse booking #' . $bookingId, 'ref_type' => 'WarehouseBooking', 'ref_id' => $bookingId,
                    'after' => fn ($txId) => DB::table('warehouse_bookings')->where('id', $bookingId)->update(['transaction_reference' => (string) $txId]),
                ];
            }

            if ($status === 'cancelled') {
                DB::table('warehouse_booking_cancellations')->insert([
                    'warehouse_booking_id' => $bookingId,
                    'user_id' => $this->client->id,
                    'cancelled_by' => 'client',
                    'cancellation_reason' => 'Shipment delayed by supplier',
                    'booking_start_date' => $start->toDateString(),
                    'cancellation_date' => $row['cancelled_at']->toDateString(),
                    'days_before_booking' => (int) $row['cancelled_at']->copy()->startOfDay()->diffInDays($start),
                    'allowed_cancellation_days' => 7,
                    'refund_percentage' => 50,
                    'original_amount' => $final,
                    'refund_amount' => $row['refund_amount'],
                    'refund_status' => 'completed',
                    'refund_processed_at' => $row['cancelled_at']->copy()->addDay(),
                    'created_at' => $row['cancelled_at'],
                    'updated_at' => $row['cancelled_at'],
                ]);
                $this->walletCredit($row['cancelled_at']->copy()->addDay(), $row['refund_amount'], 'refund', 'Refund for warehouse booking #' . $bookingId, 'WarehouseBooking', $bookingId);
            } elseif ($paid) {
                $this->earning('warehouse', 'warehouse', $bookingId, null, 'warehouse_bookings', $final, $unit->user_id, $created);
            }
            $this->count('warehouse');
        }

        // A couple of liked warehouses for the wishlist card.
        foreach ($units->slice(-2) as $unit) {
            $exists = DB::table('warehouse_likes')->where('user_id', $this->client->id)->where('warehouse_unit_id', $unit->id)->exists();
            if (! $exists) {
                DB::table('warehouse_likes')->insert(['user_id' => $this->client->id, 'warehouse_unit_id' => $unit->id, 'created_at' => $this->now, 'updated_at' => $this->now]);
            }
        }
    }

    // ------------------------------------------------------------------
    // Courier
    // ------------------------------------------------------------------

    private function seedCourierShipments(): void
    {
        $vendorId = DB::table('users')->where('email', 'vendor@example.com')->value('id');
        $registrationId = $vendorId ? DB::table('vendor_service_registrations')->where('user_id', $vendorId)->where('status', 'approved')
            ->whereIn('service_sub_category_id', DB::table('service_sub_categories')->where('slug', 'domestic')->select('id'))
            ->value('id') : null;

        $sender = $this->courierContact('sender', $this->client->name, $this->client->email, $this->clientPhone(), 'Client Trading (Pvt) Ltd', true,
            ['label' => 'Office', 'line1' => '45 Galle Road', 'city' => 'Colombo', 'state' => 'Western', 'postal_code' => '00300', 'country' => 'LK', 'lat' => 6.9022, 'lng' => 79.8530]);
        $recipients = [
            $this->courierContact('recipient', 'Nadeesha Perera', 'nadeesha.perera@example.com', '+94771234561', null, true,
                ['label' => 'Home', 'line1' => '12 Peradeniya Road', 'city' => 'Kandy', 'state' => 'Central', 'postal_code' => '20000', 'country' => 'LK', 'lat' => 7.2906, 'lng' => 80.6337]),
            $this->courierContact('recipient', 'Ravi Kumar', 'ravi.kumar@example.com', '+919812345670', 'Kumar Exports', true,
                ['label' => 'Office', 'line1' => '88 Anna Salai', 'city' => 'Chennai', 'state' => 'Tamil Nadu', 'postal_code' => '600002', 'country' => 'IN', 'lat' => 13.0604, 'lng' => 80.2496]),
            $this->courierContact('recipient', 'Sarah Fernando', 'sarah.fernando@example.com', '+94771234562', null, false,
                ['label' => 'Home', 'line1' => '7 Lighthouse Street', 'city' => 'Galle', 'state' => 'Southern', 'postal_code' => '80000', 'country' => 'LK', 'lat' => 6.0329, 'lng' => 80.2168]),
            $this->courierContact('recipient', 'Tharindu Jayasuriya', 'tharindu.j@example.com', '+94771234563', 'Jaya Hardware', false,
                ['label' => 'Shop', 'line1' => '230 Main Street', 'city' => 'Negombo', 'state' => 'Western', 'postal_code' => '11500', 'country' => 'LK', 'lat' => 7.2083, 'lng' => 79.8358]),
        ];

        // [created days ago, pickup in N days, status, recipient idx, package type, weight, cost LKR, payment: paid|pending|cancelled|cod]
        $plan = [
            [140, -139, 'delivered', 0, 'parcel', 2.5, 1850, 'paid'],
            [62, -60, 'cancelled', 3, 'parcel', 4.0, 2400, 'cancelled'],
            [35, -34, 'delivered', 2, 'document', 0.5, 950, 'cod'],
            [4, -3, 'in_transit', 1, 'parcel', 3.2, 14500, 'paid'],
            [2, -1, 'out_for_delivery', 3, 'freight', 45.0, 9800, 'paid'],
            [1, 1, 'confirmed', 0, 'document', 0.8, 1100, 'paid'],
            [0, 2, 'pending', 2, 'parcel', 1.6, 1650, 'pending'],
        ];

        foreach ($plan as $i => [$createdAgo, $pickupIn, $status, $rIdx, $pkgType, $weight, $cost, $pay]) {
            [$recipient, $recipientAddress] = $recipients[$rIdx];
            [$senderContact, $senderAddress] = $sender;
            $international = $rIdx === 1;
            $created = $this->now->copy()->subDays($createdAgo)->setTime(9, 30)->min($this->now->copy()->subHours(3));
            $pickup = $this->now->copy()->addDays($pickupIn)->startOfDay();
            $cod = $pay === 'cod';
            $delivered = $status === 'delivered';

            $shipmentId = DB::table('courier_shipments')->insertGetId([
                'reference' => 'CR-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 8)),
                'tracking_pin' => $this->pin(),
                'requested_by_user_id' => $this->client->id,
                'assigned_vendor_user_id' => $vendorId,
                'assigned_vendor_registration_id' => $registrationId,
                'sender_contact_id' => $senderContact,
                'recipient_contact_id' => $recipient,
                'sender_address_id' => $senderAddress,
                'recipient_address_id' => $recipientAddress,
                'service_level' => $international || $pkgType === 'document' ? 'express' : 'standard',
                'shipment_type' => $pkgType,
                'status' => $status,
                'assignment_category' => $international ? 'international' : 'domestic',
                'assignment_status' => $vendorId ? 'assigned' : 'unassigned',
                'assigned_at' => $vendorId ? $created->copy()->addMinutes(10) : null,
                'pickup_date' => $pickup->toDateString(),
                'pickup_window_start' => '09:00:00',
                'pickup_window_end' => '12:00:00',
                'insurance_required' => $international,
                'declared_value' => $international ? 45000 : 5000,
                'is_cod_enabled' => $cod,
                'cod_requested_amount' => $cod ? $cost : null,
                'cod_requested_method' => $cod ? 'cash' : null,
                'cod_collection_status' => $cod ? 'collected' : null,
                'cod_collected_amount' => $cod ? $cost : null,
                'cod_collection_recorded_at' => $cod ? $pickup->copy()->addDay()->setTime(15, 0) : null,
                'currency_code' => 'LKR',
                'estimated_cost' => $cost,
                'actual_cost' => $delivered ? $cost : null,
                'delivery_notes' => $i % 2 ? 'Call before delivery' : null,
                'created_at' => $created,
                'updated_at' => $created,
            ]);

            DB::table('courier_packages')->insert([
                'shipment_id' => $shipmentId,
                'label' => ucfirst($pkgType) . ' 1',
                'package_type' => $pkgType,
                'service_tier_key' => $international ? 'express' : 'standard',
                'service_tier_label' => $international ? 'Express' : 'Standard',
                'service_eta' => $international ? '3-5 days' : '1-2 days',
                'quoted_price_usd' => round($cost / 300, 2),
                'quantity' => 1,
                'weight_kg' => $weight,
                'length_cm' => $pkgType === 'document' ? 32 : 40,
                'width_cm' => $pkgType === 'document' ? 24 : 30,
                'height_cm' => $pkgType === 'document' ? 2 : 25,
                'declared_value' => $international ? 45000 : 5000,
                'description' => ['parcel' => 'Clothing and accessories', 'document' => 'Signed contracts', 'freight' => 'Hardware supplies'][$pkgType],
                'hs_code' => $international ? '6109.10' : null,
                'created_at' => $created,
                'updated_at' => $created,
            ]);

            // Card payments the same way ClientCourierController writes them; COD has no card row.
            if (! $cod) {
                $paid = $pay === 'paid' || $delivered;
                DB::table('courier_shipment_payments')->insert([
                    'courier_shipment_id' => $shipmentId,
                    'requested_by_user_id' => $this->client->id,
                    'provider' => 'paymentslk',
                    'payment_method' => 'card',
                    'is_required' => true,
                    'amount' => $cost,
                    'currency_code' => 'LKR',
                    'status' => $paid ? 'paid' : $pay,
                    'gateway_order_id' => 'DEMO-CR-' . $shipmentId,
                    'tx_reference' => $paid ? 'TXN-DEMO-CR-' . $shipmentId : null,
                    'gateway_status' => $paid ? 'SUCCESS' : null,
                    'initiated_at' => $created,
                    'paid_at' => $paid ? $created->copy()->addMinutes(3) : null,
                    'created_at' => $created,
                    'updated_at' => $created,
                ]);
            }

            $this->courierTracking($shipmentId, $status, $created, $pickup, $recipientAddress);
            $this->count('courier');
        }
    }

    /** @return array{0:int,1:int} contact id, primary address id */
    private function courierContact(string $role, string $name, string $email, string $phone, ?string $company, bool $favorite, array $addr): array
    {
        $contactId = DB::table('courier_contacts')->insertGetId([
            'user_id' => $this->client->id,
            'role' => $role,
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'company_name' => $company,
            'preferred_contact_method' => 'phone',
            'is_favorite' => $favorite,
            'created_at' => $this->now,
            'updated_at' => $this->now,
        ]);
        $addressId = DB::table('courier_addresses')->insertGetId([
            'contact_id' => $contactId,
            'label' => $addr['label'],
            'line1' => $addr['line1'],
            'city' => $addr['city'],
            'state' => $addr['state'],
            'postal_code' => $addr['postal_code'],
            'country' => $addr['country'],
            'latitude' => $addr['lat'],
            'longitude' => $addr['lng'],
            'is_primary' => true,
            'created_at' => $this->now,
            'updated_at' => $this->now,
        ]);

        return [$contactId, $addressId];
    }

    private function courierTracking(int $shipmentId, string $status, Carbon $created, Carbon $pickup, int $recipientAddressId): void
    {
        $city = DB::table('courier_addresses')->where('id', $recipientAddressId)->value('city');
        $steps = [
            ['created', 'Colombo', $created, 'Shipment booked'],
            ['assigned', 'Colombo', $created->copy()->addMinutes(10), 'Assigned to courier partner'],
        ];
        $flow = [
            ['picked_up', 'Colombo', $pickup->copy()->setTime(10, 30), 'Picked up from sender'],
            ['in_transit', 'Colombo Hub', $pickup->copy()->setTime(18, 0), 'In transit to destination hub'],
            ['out_for_delivery', $city, $pickup->copy()->addDay()->setTime(8, 30), 'Out for delivery'],
            ['delivered', $city, $pickup->copy()->addDay()->setTime(14, 45), 'Delivered to recipient'],
        ];
        $reach = ['pending' => 0, 'confirmed' => 0, 'cancelled' => 0, 'in_transit' => 2, 'out_for_delivery' => 3, 'delivered' => 4][$status] ?? 0;
        if ($status === 'pending') {
            $steps = [$steps[0]];
        }
        $steps = array_merge($steps, array_slice($flow, 0, $reach));
        if ($status === 'cancelled') {
            $steps[] = ['cancelled', 'Colombo', $created->copy()->addDays(1), 'Cancelled by customer'];
        }

        foreach ($steps as [$event, $location, $at, $desc]) {
            DB::table('courier_tracking_events')->insert([
                'shipment_id' => $shipmentId,
                'status' => $event,
                'location' => $location,
                'recorded_at' => $at,
                'description' => $desc,
                'created_at' => $at,
                'updated_at' => $at,
            ]);
        }
    }

    // ------------------------------------------------------------------
    // Wallet
    // ------------------------------------------------------------------

    /**
     * Writes top-ups, then every collected payment/refund in date order with a
     * running balance_after, the way WalletService would have. The first
     * top-up is sized so the balance never goes below zero.
     */
    private function seedWallet(): void
    {
        $wallet = DB::table('wallets')->where('user_id', $this->client->id)->first();
        if (! $wallet) {
            $id = DB::table('wallets')->insertGetId(['user_id' => $this->client->id, 'balance' => 0, 'currency' => 'LKR', 'created_at' => $this->now, 'updated_at' => $this->now]);
            $wallet = DB::table('wallets')->find($id);
        }

        $topup = fn (int $daysAgo, float $amount, string $order, string $status = 'completed') => [
            'at' => $this->now->copy()->subDays($daysAgo)->setTime(8, 45), 'type' => 'topup', 'amount' => $amount, 'status' => $status,
            'description' => 'Wallet top-up via Payments.lk', 'order' => $order,
        ];
        $events = array_merge($this->walletEvents, [
            $topup(140, 0, self::MARKER),               // sized below
            $topup(70, 25000, 'DEMO-CLIENT-TOPUP-2'),
            $topup(20, 10000, 'DEMO-CLIENT-TOPUP-3', 'failed'),
            $topup(10, 15000, 'DEMO-CLIENT-TOPUP-4'),
        ]);
        usort($events, fn ($a, $b) => $a['at'] <=> $b['at']);

        // Size the first top-up so the running balance never dips below zero.
        $running = (float) $wallet->balance;
        $lowest = $running;
        foreach ($events as $e) {
            if (($e['status'] ?? 'completed') === 'completed') {
                $running += $e['amount'];
                $lowest = min($lowest, $running);
            }
        }
        $first = max(50000, ceil(max(0, -$lowest) / 5000) * 5000 + 10000);
        foreach ($events as &$e) {
            if (($e['order'] ?? null) === self::MARKER) {
                $e['amount'] = $first;
            }
        }
        unset($e);

        $balance = (float) $wallet->balance;
        foreach ($events as $e) {
            $status = $e['status'] ?? 'completed';
            if ($status === 'completed') {
                $balance = round($balance + $e['amount'], 2);
            }
            $txId = DB::table('wallet_transactions')->insertGetId([
                'wallet_id' => $wallet->id,
                'type' => $e['type'],
                'amount' => abs($e['amount']),
                'balance_after' => $balance,
                'reference_type' => $e['ref_type'] ?? null,
                'reference_id' => $e['ref_id'] ?? null,
                'status' => $status,
                'provider' => $e['type'] === 'topup' ? 'paymentslk' : null,
                'gateway_order_id' => $e['order'] ?? null,
                'gateway_status' => $e['type'] === 'topup' ? ($status === 'completed' ? 'SUCCESS' : 'FAILED') : null,
                'initiated_at' => $e['type'] === 'topup' ? $e['at'] : null,
                'failed_at' => $status === 'failed' ? $e['at'] : null,
                'failure_reason' => $status === 'failed' ? 'Card declined by issuer' : null,
                'description' => $e['description'],
                'created_at' => $e['at'],
                'updated_at' => $e['at'],
            ]);
            if (isset($e['after'])) {
                ($e['after'])($txId);
            }
        }

        DB::table('wallets')->where('id', $wallet->id)->update(['balance' => $balance, 'updated_at' => $this->now]);
        $this->made['wallet_balance'] = number_format($balance, 2, '.', '');
    }

    private function walletDebit(Carbon $at, float $amount, string $description, string $refType, int $refId, string $payTable, int $paymentId): void
    {
        // The ticket controllers store the wallet tx id as the payment's tx_reference.
        $this->walletEvents[] = [
            'at' => $at->copy()->addMinute(), 'type' => 'payment', 'amount' => -$amount, 'description' => $description,
            'ref_type' => $refType, 'ref_id' => $refId,
            'after' => fn ($txId) => DB::table($payTable)->where('id', $paymentId)->update(['tx_reference' => (string) $txId]),
        ];
    }

    private function walletCredit(Carbon $at, float $amount, string $type, string $description, string $refType, int $refId): void
    {
        $this->walletEvents[] = ['at' => $at->copy(), 'type' => $type, 'amount' => $amount, 'description' => $description, 'ref_type' => $refType, 'ref_id' => $refId];
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    /**
     * A schedule on today+offset. Future dates use the seeded timetable; past
     * trips get their own schedule row (copied from a timetable route) since the
     * timetable seeders only create upcoming departures.
     */
    private function scheduleFor(string $table, string $vehicleFk, int $dayOffset, int $i, string $pastStatus): ?object
    {
        $date = $this->now->copy()->addDays($dayOffset)->toDateString();

        if ($dayOffset > 0) {
            $options = DB::table($table)->where('status', 'active')->whereDate('date', $date)->orderBy('departure_time')->get();
            if ($options->isEmpty()) {
                $options = DB::table($table)->where('status', 'active')->whereDate('date', '>=', $this->now->copy()->addDay()->toDateString())->orderBy('date')->get();
            }

            return $options->isEmpty() ? null : $options[$i % $options->count()];
        }

        $template = DB::table($table)->orderBy('id')->skip($i)->first() ?? DB::table($table)->orderBy('id')->first();
        if (! $template) {
            return null;
        }
        $row = (array) $template;
        unset($row['id']);
        $row['date'] = $date;
        $row['status'] = $pastStatus;
        $row['created_at'] = $row['updated_at'] = $this->now->copy()->addDays($dayOffset - 30);

        return DB::table($table)->find(DB::table($table)->insertGetId($row));
    }

    /** Booked a few days/weeks before travel, never in the future. */
    private function ticketCreatedAt(int $createdAgo, int $dayOffset): Carbon
    {
        $created = $this->now->copy()->subDays($createdAgo)->setTime(16, 20);

        return $created->min($this->now->copy()->subHours(2));
    }

    private function freeSeats(string $table, string $fk, int $scheduleId, int $count, \Closure $label): array
    {
        $taken = DB::table($table)->where($fk, $scheduleId)->where('status', '!=', 'cancelled')->pluck('seat_numbers')
            ->flatMap(fn ($s) => json_decode((string) $s, true) ?: [])->map(fn ($s) => (string) $s)->all();
        $seats = [];
        for ($n = 11; count($seats) < $count && $n < 80; $n++) {
            if (! in_array($label($n), $taken, true)) {
                $seats[] = $label($n);
            }
        }

        return $seats;
    }

    private function ticketPayment(string $table, string $fk, int $bookingId, float $amount, string $pay, Carbon $created, string $prefix): int
    {
        $isWallet = $pay === 'wallet';
        $paid = $pay !== 'card_pending';

        return DB::table($table)->insertGetId([
            $fk => $bookingId,
            'method' => $isWallet ? 'Wallet' : 'Card',
            'option' => 'full',
            'amount_paid' => $amount,
            'status' => $paid ? 'paid' : 'pending',
            'provider' => $isWallet ? 'wallet' : 'paymentslk',
            'gateway_order_id' => $isWallet ? null : "DEMO-{$prefix}-{$bookingId}",
            'gateway_status' => $paid && ! $isWallet ? 'SUCCESS' : null,
            'tx_reference' => $paid && ! $isWallet ? "TXN-DEMO-{$prefix}-{$bookingId}" : null,
            'initiated_at' => $created,
            'paid_at' => $paid ? $created->copy()->addMinute() : null,
            'created_at' => $created,
            'updated_at' => $created,
        ]);
    }

    /** Same shape as VendorBookingTallySeeder::earning(), so vendor reports include these bookings. */
    private function earning(string $bookingType, string $serviceType, int $bookingId, ?int $paymentId, string $paymentTable, float $amount, ?int $vendorId, Carbon $at): void
    {
        if (! $vendorId) {
            return;
        }
        $pct = (float) Commission::where('service_type', $serviceType)->value('commission_percentage');
        $total = round($amount * $pct / 100, 2);
        DB::table('commission_earnings')->insert([
            'booking_type' => $bookingType,
            'booking_id' => $bookingId,
            'payment_id' => $paymentId,
            'payment_table' => $paymentTable,
            'service_type' => $serviceType,
            'booking_amount' => $amount,
            'commission_percentage' => $pct,
            'total_commission' => $total,
            'admin_amount' => round($total / 2, 2),
            'vendor_amount' => round($total / 2, 2),
            'admin_percentage' => 50,
            'vendor_percentage' => 50,
            'vendor_id' => $vendorId,
            'status' => 'paid',
            'paid_at' => $at->copy()->addMinutes(5),
            'created_at' => $at,
            'updated_at' => $at,
        ]);
    }

    private function clientName(): array
    {
        $parts = preg_split('/\s+/', trim((string) $this->client->name), 2);

        return [ucfirst($parts[0] ?: 'Client'), ucfirst($parts[1] ?? 'User')];
    }

    private function clientPhone(): string
    {
        return $this->client->phone ?? '+94771234500';
    }

    private function pin(): string
    {
        return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }

    private function count(string $key): void
    {
        $this->made[$key] = ($this->made[$key] ?? 0) + 1;
    }
}
