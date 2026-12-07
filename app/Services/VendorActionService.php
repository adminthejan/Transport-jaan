<?php

namespace App\Services;

use App\Models\AirVehicleBookings;
use App\Models\Booking;
use App\Models\BusBooking;
use App\Models\Courier\CourierShipment;
use App\Models\SeaVehicleBookings;
use App\Models\TrainBooking;
use App\Models\Warehouse\WarehouseBooking;
use App\Models\Warehouse\WarehouseQuoteRequest;
use Illuminate\Support\Facades\Log;

/**
 * "Action Required" for the vendor home: work that is waiting on the vendor,
 * each with the page where it can be dealt with. Only items with a non-zero
 * count are returned, most time-critical first.
 */
class VendorActionService
{
    /** @return array<int, array{key: string, title: string, detail: string, count: int, severity: string, label: string, href: string}> */
    public function forVendor(int $vendorId): array
    {
        $ownVehicle = fn ($q) => $q->where('provider_id', $vendorId);
        $pendingVehicle = fn (string $model) => $model::query()->whereHas('vehicle', $ownVehicle)->where('status', 'pending')->count();
        $ownUnit = fn ($q) => $q->where('user_id', $vendorId);

        $sources = [
            ['courier', 'Courier shipments awaiting your approval', 'Customers cannot pay until you approve.', 'high', 'Review', '/courierService/bookings',
                fn () => CourierShipment::query()->where('assigned_vendor_user_id', $vendorId)->where('vendor_approval_status', 'pending')->where('status', '!=', 'cancelled')->count()],
            ['vehicle', 'Vehicle bookings pending', 'Confirm or decline these rentals.', 'high', 'Open bookings', '/vendors/bookings',
                fn () => $pendingVehicle(Booking::class) + $pendingVehicle(AirVehicleBookings::class) + $pendingVehicle(SeaVehicleBookings::class)],
            ['warehouse', 'Warehouse reservations pending', 'Approve or reject space requests.', 'high', 'Open reservations', '/vendors/warehouse/reservations',
                fn () => WarehouseBooking::query()->whereHas('warehouseUnit', $ownUnit)->where('status', 'pending')->count()],
            ['quotes', 'Warehouse quote requests', 'Send your price to the customer.', 'medium', 'Send quotes', '/vendors/warehouse/quotes',
                fn () => WarehouseQuoteRequest::query()->whereHas('warehouseUnit', $ownUnit)->where('status', 'pending')->count()],
            ['tickets', 'Bus and train bookings pending', 'Check these ticket bookings.', 'medium', 'Open bookings', '/ticketBooking/bookings',
                fn () => BusBooking::query()->whereHas('busSchedule.bus', fn ($q) => $q->where('vendor_id', $vendorId))->where('status', 'pending')->count()
                    + TrainBooking::query()->whereHas('trainSchedule.train', fn ($q) => $q->where('vendor_id', $vendorId))->where('status', 'pending')->count()],
        ];

        $actions = [];
        foreach ($sources as [$key, $title, $detail, $severity, $label, $href, $counter]) {
            try {
                $count = (int) $counter();
            } catch (\Throwable $e) {
                // One broken source must not take the vendor home page down.
                Log::warning('Vendor action source failed', ['source' => $key, 'error' => $e->getMessage()]);
                continue;
            }
            if ($count > 0) {
                $actions[] = compact('key', 'title', 'detail', 'count', 'severity', 'label', 'href');
            }
        }

        return $actions;
    }
}
