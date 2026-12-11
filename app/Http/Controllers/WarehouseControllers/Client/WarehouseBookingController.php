<?php

namespace App\Http\Controllers\WarehouseControllers\Client;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Carbon\Carbon;
use App\Models\Warehouse\WarehouseUnit;
use App\Models\Warehouse\WarehouseBooking;
use App\Models\Notification;
use App\Models\Warehouse\WarehouseReview;
use App\Models\Warehouse\WarehouseLike;
use App\Models\Warehouse\WarehouseAmenity;
use App\Services\PaymentsLkGatewayService;
use App\Services\WalletService;
use App\Services\InsufficientWalletBalanceException;

class WarehouseBookingController extends Controller
{
    /**
     * Display the warehouse category selection page
     */
    public function category()
    {
        return Inertia::render('Web/components/warehouseBooking/bookingCategoryPage');
    }

    public function dashboardData(Request $request)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'Authentication required.',
            ], 401);
        }

        $user = Auth::user();
        $now = Carbon::now();

        $baseQuery = WarehouseBooking::query()->where('user_id', $user->id);

        $activeStatuses = ['pending', 'confirmed', 'active'];

        // Money is owed only on a live booking whose payment hasn't gone through.
        $unpaid = fn () => (clone $baseQuery)
            ->whereIn('status', $activeStatuses)
            ->where(fn ($q) => $q->whereNull('payment_status')->orWhereIn('payment_status', ['pending', 'failed']));

        $stats = [
            'activeBookings' => (clone $baseQuery)->whereIn('status', $activeStatuses)->count(),
            'upcomingMoveIns' => (clone $baseQuery)
                ->whereIn('status', ['pending', 'confirmed'])
                ->whereDate('start_date', '>=', $now->toDateString())
                ->count(),
            'expiringSoon' => (clone $baseQuery)
                ->whereIn('status', $activeStatuses)
                ->whereNotNull('end_date')
                ->whereBetween('end_date', [$now->toDateString(), $now->copy()->addDays(30)->toDateString()])
                ->count(),
            'pendingPayments' => $unpaid()->count(),
            'completedBookings' => (clone $baseQuery)->whereIn('status', ['completed', 'closed'])->count(),
            'totalSpend' => (clone $baseQuery)
                ->where('payment_status', 'paid')
                ->where('status', '!=', 'cancelled')
                ->sum('final_amount'),
            'likedWarehouses' => WarehouseLike::where('user_id', $user->id)->count(),
        ];

        $upcoming = (clone $baseQuery)
            ->with(['warehouseUnit.mainImage'])
            ->whereIn('status', ['pending', 'confirmed', 'active'])
            ->whereDate('start_date', '>=', $now->copy()->subDays(1)->toDateString())
            ->orderBy('start_date')
            ->limit(5)
            ->get()
            ->map(function (WarehouseBooking $booking) {
                $unit = $booking->warehouseUnit;
                return [
                    'id' => $booking->id,
                    'reference' => $booking->booking_reference,
                    'status' => $booking->status,
                    'payment_status' => $booking->payment_status ?: 'pending',
                    'start_date' => optional($booking->start_date)?->toDateString(),
                    'end_date' => optional($booking->end_date)?->toDateString(),
                    'amount' => $booking->final_amount ?? $booking->total_amount,
                    'warehouse' => $unit ? [
                        'id' => $unit->id,
                        'name' => $unit->name,
                        'type' => $unit->type,
                        'address' => $unit->address,
                        'main_image' => optional($unit->mainImage)->url,
                    ] : null,
                ];
            })
            ->values();

        $recentActivity = (clone $baseQuery)
            ->with(['warehouseUnit', 'cancellation'])
            ->orderByDesc('created_at')
            ->limit(25)
            ->get()
            ->map(function (WarehouseBooking $booking) {
                $unit = $booking->warehouseUnit;
                $cancellation = $booking->cancellation;
                
                return [
                    'id' => $booking->id,
                    'reference' => $booking->booking_reference,
                    'status' => $booking->status,
                    'payment_status' => $booking->payment_status ?: 'pending',
                    'start_date' => optional($booking->start_date)?->toDateTimeString(),
                    'end_date' => optional($booking->end_date)?->toDateTimeString(),
                    'created_at' => optional($booking->created_at)?->toDateTimeString(),
                    'amount' => $booking->final_amount ?? $booking->total_amount,
                    'final_amount' => $booking->final_amount,
                    'total_amount' => $booking->total_amount,
                    'cancelled_by' => $booking->cancelled_by,
                    'cancelled_at' => optional($booking->cancelled_at)?->toDateTimeString(),
                    'refund_percentage' => $booking->refund_percentage,
                    'refund_amount' => $booking->refund_amount,
                    'cancellation_reason' => $cancellation ? $cancellation->cancellation_reason : null,
                    'refund_status' => $cancellation ? $cancellation->refund_status : null,
                    'warehouse' => $unit ? [
                        'id' => $unit->id,
                        'name' => $unit->name,
                        'type' => $unit->type,
                        'address' => $unit->address,
                    ] : null,
                ];
            })
            ->values();

    $wishlistPayload = $this->buildWishlistPayload($user->id);
    $likedIds = $wishlistPayload['likedIds'];
    $wishlist = $wishlistPayload['wishlist'];

        $preferredTypes = (clone $baseQuery)
            ->with('warehouseUnit:id,type,address')
            ->latest('start_date')
            ->limit(5)
            ->get()
            ->pluck('warehouseUnit.type')
            ->filter()
            ->unique()
            ->values();

        $preferredCities = (clone $baseQuery)
            ->with('warehouseUnit:id,address')
            ->latest('start_date')
            ->limit(5)
            ->get()
            ->pluck('warehouseUnit.address')
            ->filter()
            ->map(function ($address) {
                $city = trim(Str::afterLast($address, ','));
                return $city ?: trim($address);
            })
            ->filter()
            ->unique()
            ->values();

        $recommendedQuery = WarehouseUnit::query()
            ->approved()
            ->active()
            ->available()
            ->with([
                'mainImage',
                'amenities' => function ($q) {
                    $q->available();
                },
            ])
            ->withAvg('reviews', 'rating')
            ->withCount(['reviews', 'likes'])
            ->limit(40);

        if ($preferredTypes->isNotEmpty()) {
            $recommendedQuery->whereIn('type', $preferredTypes);
        }

        if ($preferredCities->isNotEmpty()) {
            $recommendedQuery->orWhere(function ($q) use ($preferredCities) {
                foreach ($preferredCities as $index => $city) {
                    $comparison = ['address', 'like', '%' . $city . '%'];
                    if ($index === 0) {
                        $q->where(...$comparison);
                    } else {
                        $q->orWhere(...$comparison);
                    }
                }
            });
        }

        $recommended = $recommendedQuery
            ->get()
            ->map(function (WarehouseUnit $unit) use ($likedIds) {
                return $this->formatWarehouseUnitSummary($unit, [
                    'is_liked' => $likedIds->contains($unit->id),
                ]);
            })
            ->values();

        $filters = [
            'types' => WarehouseUnit::approved()->active()->distinct()->pluck('type')->filter()->values(),
            'locations' => WarehouseUnit::approved()->active()->pluck('address')
                ->filter()
                ->map(function ($address) {
                    $city = trim(Str::afterLast($address, ','));
                    return $city ?: trim($address);
                })
                ->filter()
                ->unique()
                ->values(),
            'amenities' => WarehouseAmenity::available()->distinct()->orderBy('name')->pluck('name')->filter()->values(),
        ];

        $billing = [
            'outstanding' => $unpaid()->sum('final_amount'),
            'paidThisYear' => (clone $baseQuery)
                ->whereYear('payment_date', $now->year)
                ->where('payment_status', 'paid')
                ->sum('final_amount'),
            'nextInvoiceDate' => $unpaid()->orderBy('start_date')->value('start_date'),
        ];

        $documents = (clone $baseQuery)
            ->whereNotNull('documents')
            ->orderByDesc('updated_at')
            ->limit(10)
            ->get()
            ->flatMap(function (WarehouseBooking $booking) {
                $docs = $booking->documents;
                if (is_string($docs)) {
                    $docs = json_decode($docs, true) ?: [];
                }

                if (!is_array($docs)) {
                    return collect();
                }

                return collect($docs)->map(function ($doc) use ($booking) {
                    $path = $doc['path'] ?? $doc['file_path'] ?? null;
                    $url = $doc['url'] ?? ($path ? Storage::url($path) : null);

                    return [
                        'booking_id' => $booking->id,
                        'reference' => $booking->booking_reference,
                        'name' => $doc['name'] ?? ($doc['original_name'] ?? 'Document'),
                        'url' => $url,
                        'updated_at' => optional($booking->updated_at)?->toDateTimeString(),
                    ];
                });
            })
            ->values();

        // Space the client has booked, measured against the capacity of the units it sits in.
        $spaceBookings = (clone $baseQuery)
            ->with('warehouseUnit:id,name,type,total_area')
            ->whereIn('status', ['pending', 'confirmed', 'active'])
            ->get();
        $sqft = fn ($b) => (float) preg_replace('/[^0-9.]/', '', (string) $b->required_space);
        $occupiedSqft = $spaceBookings->whereIn('status', ['confirmed', 'active'])->sum($sqft);
        $reservedSqft = $spaceBookings->where('status', 'pending')->sum($sqft);
        $capacitySqft = (float) $spaceBookings->pluck('warehouseUnit')->filter()->unique('id')->sum(fn ($u) => (float) $u->total_area);
        $capacitySqft = max($capacitySqft, $occupiedSqft + $reservedSqft);

        $occupancy = [
            'occupied' => round($occupiedSqft, 2),
            'reserved' => round($reservedSqft, 2),
            'available' => round(max(0, $capacitySqft - $occupiedSqft - $reservedSqft), 2),
            'capacity' => round($capacitySqft, 2),
            'percent' => $capacitySqft > 0 ? round(($occupiedSqft / $capacitySqft) * 100, 1) : 0,
        ];

        $horizon = $now->copy()->addDays(30)->toDateString();
        $operations = collect();
        foreach ((clone $baseQuery)->with('warehouseUnit:id,name')->whereIn('status', ['pending', 'confirmed', 'active'])->get() as $b) {
            $name = optional($b->warehouseUnit)->name;
            if ($b->start_date && $b->start_date->toDateString() >= $now->toDateString() && $b->start_date->toDateString() <= $horizon) {
                $operations->push(['kind' => 'Move in', 'date' => $b->start_date->toDateString(), 'warehouse' => $name, 'reference' => $b->booking_reference, 'status' => $b->status]);
            }
            if ($b->end_date && $b->end_date->toDateString() >= $now->toDateString() && $b->end_date->toDateString() <= $horizon) {
                $operations->push(['kind' => 'Move out', 'date' => $b->end_date->toDateString(), 'warehouse' => $name, 'reference' => $b->booking_reference, 'status' => $b->status]);
            }
        }
        $operations = $operations->sortBy('date')->values();

        $storageTypes = $spaceBookings->groupBy(fn ($b) => optional($b->warehouseUnit)->type ?: 'Other')
            ->map(fn ($g, $type) => ['type' => $type, 'count' => $g->count()])->values();

        $alerts = collect();
        if (($billing['outstanding'] ?? 0) > 0) {
            $alerts->push(['level' => 'warning', 'title' => 'Payment due', 'detail' => 'Outstanding balance of ' . number_format((float) $billing['outstanding'], 2) . ' on your bookings.']);
        }
        foreach ($spaceBookings->filter(fn ($b) => $b->end_date && $b->end_date->between($now->copy()->startOfDay(), $now->copy()->addDays(30))) as $b) {
            $alerts->push(['level' => 'danger', 'title' => 'Booking expiring', 'detail' => ($b->booking_reference ?? 'Booking') . ' ends on ' . $b->end_date->toDateString() . '.']);
        }
        if ($documents->isEmpty() && $spaceBookings->isNotEmpty()) {
            $alerts->push(['level' => 'info', 'title' => 'Document missing', 'detail' => 'No documents are attached to your bookings yet.']);
        }

        return response()->json([
            'success' => true,
            'stats' => $stats,
            'upcoming' => $upcoming,
            'recentActivity' => $recentActivity,
            'recommended' => $recommended,
            'likedWarehouseIds' => $likedIds->values()->all(),
            'wishlist' => $wishlist,
            'filters' => $filters,
            'billing' => $billing,
            'documents' => $documents,
            'occupancy' => $occupancy,
            'operations' => $operations,
            'storageTypes' => $storageTypes,
            'alerts' => $alerts->take(6)->values(),
            'lastUpdated' => $now->toDateTimeString(),
        ]);
    }
    /**
     * Display warehouses by type
     */
    public function index($type)
    {
        // Get warehouses by type
        $warehouses = WarehouseUnit::query()
            ->where('type', $type)
            ->active()
            ->approved()
            ->with(['amenities', 'images'])
            ->get();

        $warehouseDetails = $warehouses->map(function ($warehouse) {
            return [
                'warehouse_id' => $warehouse->id,
                'area' => $warehouse->total_area,
                'capacity' => $warehouse->capacity,
                'amenities' => $warehouse->amenities ?? [],
                'type' => $warehouse->type,
                'price_per_day' => $warehouse->price,
                'name' => $warehouse->name,
                'description' => $warehouse->description,
                'address' => $warehouse->address
            ];
        });

        $warehouseImages = $warehouses->map(function ($warehouse) {
            return [
                'warehouse_id' => $warehouse->id,
                'images' => $warehouse->images ?? []
            ];
        });

        return Inertia::render('Web/components/warehouseBooking/warehouseIndex', [
            'warehouses' => $warehouses,
            'warehouseDetails' => $warehouseDetails,
            'warehouseImages' => $warehouseImages,
            'type' => $type
        ]);
    }

    /**
     * Show booking details form for specific warehouse
     */
    public function details($type, $id)
    {
        $warehouse = WarehouseUnit::query()
            ->where('id', $id)
            ->where('type', $type)
            ->active()
            ->approved()
            ->with(['amenities', 'images'])
            ->firstOrFail();

        $warehouseDetails = [
            'warehouse_id' => $warehouse->id,
            'area' => $warehouse->total_area,
            'capacity' => $warehouse->capacity,
            'amenities' => $warehouse->amenities ?? [],
            'type' => $warehouse->type,
            'price_per_day' => $warehouse->price,
            'address' => $warehouse->address,
            'name' => $warehouse->name,
            'description' => $warehouse->description
        ];

        $warehouseImages = $warehouse->images ?? [];

        return Inertia::render('Web/components/warehouseBooking/bookingPage', [
            'warehouse' => $warehouse,
            'warehouseDetails' => $warehouseDetails,
            'warehouseImages' => $warehouseImages
        ]);
    }

    /**
     * Display checkout page
     */
    public function checkout()
    {
        return Inertia::render('Web/home/warehouse/WarehouseCheckout', [
            'cancellationPolicy' => \App\Support\WarehouseCancellationPolicy::describe(),
        ]);
    }

    /**
     * Display payment page
     */
    public function payments(WalletService $wallets)
    {
        $wallet = null;
        if (Auth::check()) {
            $walletModel = $wallets->walletFor(Auth::user());
            $wallet = [
                'balance' => (float) $walletModel->balance,
                'currency' => $walletModel->currency,
            ];
        }

        return Inertia::render('Web/home/warehouse/WarehousePayments', [
            'wallet' => $wallet,
            'cancellationPolicy' => \App\Support\WarehouseCancellationPolicy::describe(),
        ]);
    }

    /**
     * Store warehouse booking
     */
    // public function store(Request $request)
    // {
    //     $validated = $request->validate([
    //         'warehouse_id' => 'required|exists:warehouse_units,id',
    //         'company_name' => 'nullable|string|max:255',
    //         'contact_person' => 'required|string|max:255',
    //         'email' => 'required|email|max:255',
    //         'phone' => 'required|string|max:20',
    //         'company_address' => 'nullable|string',
    //         'storage_type' => 'required|string',
    //         'required_space' => 'required|numeric|min:1',
    //         'goods_type' => 'nullable|string',
    //         'goods_description' => 'required|string',
    //         'estimated_weight' => 'nullable|numeric',
    //         'special_requirements' => 'nullable|string',
    //         'amenities' => 'nullable|array',
    //         'start_date' => 'required|date',
    //         'end_date' => 'nullable|date|after:start_date',
    //         'duration_months' => 'nullable|integer|min:1',
    //         'access_hours' => 'nullable|string',
    //         'special_instructions' => 'nullable|string',
    //         'monthly_rate' => 'required|numeric|min:0',
    //         'security_deposit' => 'nullable|numeric|min:0',
    //         'setup_fee' => 'nullable|numeric|min:0',
    //         'total_amount' => 'required|numeric|min:0',
    //         'tax_amount' => 'nullable|numeric|min:0',
    //         'final_amount' => 'required|numeric|min:0',
    //         'payment_method' => 'required|string',
    //         'payment_option' => 'nullable|string',
    //         'payment_reference' => 'nullable|string',
    //         'terms_accepted' => 'required|accepted',
    //         'insurance_required' => 'nullable|boolean',
    //         'notes' => 'nullable|string',
    //     ]);

    //     try {
    //         // Generate a unique booking reference
    //         $bookingReference = 'WH-' . time() . '-' . Auth::id();
            
    //         // Calculate duration in months if not provided
    //         $durationMonths = $validated['duration_months'] ?? 1;
    //         if (!$validated['duration_months'] && $validated['end_date']) {
    //             $startDate = \Carbon\Carbon::parse($validated['start_date']);
    //             $endDate = \Carbon\Carbon::parse($validated['end_date']);
    //             $durationMonths = $startDate->diffInMonths($endDate) ?: 1;
    //         }

    //         // Set default end date if not provided
    //         $endDate = $validated['end_date'] ?? \Carbon\Carbon::parse($validated['start_date'])->addMonths($durationMonths)->toDateString();
            
    //         $booking = WarehouseBooking::create([
    //             'user_id' => Auth::id(),
    //             'warehouse_unit_id' => $validated['warehouse_id'],
    //             'booking_reference' => $bookingReference,
    //             'status' => 'pending',
                
    //             // Company Information
    //             'company_name' => $validated['company_name'] ?? 'N/A',
    //             'contact_person' => $validated['contact_person'],
    //             'phone' => $validated['phone'],
    //             'email' => $validated['email'],
    //             'company_address' => $validated['company_address'] ?? 'N/A',
                
    //             // Storage Requirements
    //             'storage_type' => $validated['storage_type'],
    //             'required_space' => $validated['required_space'],
    //             'goods_type' => $validated['goods_type'] ?? 'General',
    //             'goods_description' => $validated['goods_description'],
    //             'estimated_weight' => $validated['estimated_weight'] ?? null,
    //             'special_requirements' => $validated['special_requirements'] ? json_encode(['notes' => $validated['special_requirements']]) : null,
    //             'amenities' => $validated['amenities'] ? json_encode($validated['amenities']) : null,
                
    //             // Duration & Scheduling
    //             'start_date' => $validated['start_date'],
    //             'end_date' => $endDate,
    //             'duration_months' => $durationMonths,
    //             'access_hours' => $validated['access_hours'] ?? '24/7',
    //             'special_instructions' => $validated['special_instructions'] ?? null,
                
    //             // Pricing
    //             'monthly_rate' => $validated['monthly_rate'],
    //             'security_deposit' => $validated['security_deposit'] ?? 0,
    //             'setup_fee' => $validated['setup_fee'] ?? 0,
    //             'total_amount' => $validated['total_amount'],
    //             'tax_amount' => $validated['tax_amount'] ?? 0,
    //             'final_amount' => $validated['final_amount'],
                
    //             // Payment Information
    //             'payment_method' => $validated['payment_method'],
    //             'payment_status' => 'pending',
    //             'transaction_reference' => $validated['payment_reference'] ?? null,
                
    //             // Additional Fields
    //             'terms_accepted' => true,
    //             'insurance_required' => $validated['insurance_required'] ?? false,
    //             'notes' => $validated['notes'] ?? null,
    //         ]);

    //         return response()->json([
    //             'success' => true,
    //             'message' => 'Booking created successfully!',
    //             'booking_id' => $booking->id,
    //             'booking_reference' => $booking->booking_reference,
    //             'redirect' => route('warehouse-bookings.summary', $booking->id)
    //         ]);

    //     } catch (\Exception $e) {
    //         Log::error('Warehouse booking creation failed: ' . $e->getMessage(), [
    //             'user_id' => Auth::id(),
    //             'warehouse_id' => $validated['warehouse_id'] ?? null,
    //             'error' => $e->getTraceAsString()
    //         ]);

    //         return response()->json([
    //             'success' => false,
    //             'message' => 'Failed to create booking. Please try again.',
    //             'error' => config('app.debug') ? $e->getMessage() : 'Internal server error'
    //         ], 500);
    //     }
    // }

    public function store(Request $request, WalletService $wallets)
    {
        // Debug: Log incoming request
        Log::info('Warehouse booking request received:', $request->all());

        // Check authentication
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'Please log in to make a booking.',
                'redirect' => route('signin')
            ], 401);
        }

        try {
            // Map frontend data format to backend expected format
            $requestData = $request->all();
            
            // Handle different data formats from frontend
            if (isset($requestData['move_in_date'])) {
                $requestData['start_date'] = $requestData['move_in_date'];
            }
            if (isset($requestData['move_out_date'])) {
                $requestData['end_date'] = $requestData['move_out_date'];
            }
            if (isset($requestData['storage_duration']) && !isset($requestData['duration_months'])) {
                // Extract months from storage_duration (e.g., "6 months")
                if (preg_match('/(\d+)/', $requestData['storage_duration'], $matches)) {
                    $requestData['duration_months'] = (int)$matches[1];
                }
            }
            if (isset($requestData['access_frequency'])) {
                $requestData['access_hours'] = $requestData['access_frequency'];
            }
            if (isset($requestData['special_handling'])) {
                $requestData['special_requirements'] = $requestData['special_handling'];
            }
            if (isset($requestData['climate_controlled'])) {
                $requestData['climate_control'] = $requestData['climate_controlled'];
            }
            
            // Set default values for required fields
            $requestData['required_space'] = $requestData['required_space'] ?? 1000;
            
            // Enhanced validation with better error messages
            $validated = Validator::make($requestData, [
                'warehouse_id' => 'required|exists:warehouse_units,id',
                'company_name' => 'nullable|string|max:255',
                'contact_person' => 'required|string|max:255',
                'email' => 'required|email|max:255',
                'phone' => 'required|string|max:20',
                'company_address' => 'nullable|string|max:500',
                'postal_code' => 'nullable|string|max:20',
                'tax_identification_number' => 'nullable|string|max:50',
                'storage_type' => 'required|string|max:100',
                'fulfillment_service' => 'nullable|boolean',
                'required_space' => 'required|numeric|min:0.01',
                'storage_unit' => 'nullable|string|in:sqft,sqm,cbm,pallets',
                'goods_type' => 'required|string|max:100',
                'goods_description' => 'required|string|max:1000',
                'quantity' => 'required|string|max:100',
                'estimated_weight' => 'required|numeric|min:0',
                'special_handling_required' => 'nullable|boolean',
                'special_requirements' => 'nullable|string|max:1000',
                'amenities' => 'nullable|array',
                'amenities.*' => 'string',
                'start_date' => 'required|date',
                'end_date' => 'nullable|date|after:start_date',
                'duration_months' => 'nullable|integer|min:1|max:120',
                'access_hours' => 'nullable|string|max:50',
                'special_instructions' => 'nullable|string|max:1000',
                'delivery_pickup_required' => 'nullable|boolean',
                'delivery_pickup_address' => 'required_if:delivery_pickup_required,1,true|nullable|string|max:500',
                'monthly_rate' => 'nullable|numeric|min:0', // ignored: priced server-side
                'security_deposit' => 'nullable|numeric|min:0',
                'setup_fee' => 'nullable|numeric|min:0',
                'add_ons_cost' => 'nullable|numeric|min:0',
                'total_amount' => 'nullable|numeric|min:0', // ignored: priced server-side
                'tax_amount' => 'nullable|numeric|min:0',
                'final_amount' => 'nullable|numeric|min:0', // ignored: priced server-side
                'payment_method' => 'required|in:Card,Wallet',
                'payment_option' => 'nullable|string|max:100',
                'payment_reference' => 'nullable|string|max:100',
                'terms_accepted' => 'required|accepted',
                'insurance_required' => 'nullable|boolean',
                'notes' => 'nullable|string|max:1000',
            ], [
                'warehouse_id.required' => 'Please select a warehouse.',
                'warehouse_id.exists' => 'Selected warehouse is not available.',
                'contact_person.required' => 'Contact person name is required.',
                'email.required' => 'Email address is required.',
                'phone.required' => 'Phone number is required.',
                'storage_type.required' => 'Warehouse type is required.',
                'required_space.required' => 'Required space is required.',
                'goods_type.required' => 'Cargo/goods type is required.',
                'goods_description.required' => 'Cargo description is required.',
                'quantity.required' => 'Quantity is required.',
                'estimated_weight.required' => 'Estimated weight is required.',
                'start_date.required' => 'Booking start date is required.',
                'delivery_pickup_address.required_if' => 'Please provide a pickup/delivery address.',
                'terms_accepted.accepted' => 'You must accept the terms and conditions.',
            ])->validate();

            Log::info('Validation passed for warehouse booking', ['user_id' => Auth::id()]);

            // Start database transaction
            DB::beginTransaction();

            // Verify warehouse is still available
            $warehouse = WarehouseUnit::query()
                ->where('id', $validated['warehouse_id'])
                ->active()
                ->approved()
                ->available()
                ->lockForUpdate()
                ->first();

            if (!$warehouse) {
                throw new \Exception('Selected warehouse is no longer available.');
            }

            // Prevent overselling the same physical space to overlapping bookings.
            // The row lock above serializes concurrent requests for this warehouse,
            // so the sum read here is safe from a race with another request's insert.
            // Use total_area: it is what the availability API and the booking UI show,
            // and it is the same sq ft figure the requested space is entered in.
            // `capacity` may be in another unit (sq_m, cubic_*), so it is only a fallback.
            $capacity = (float) ($warehouse->total_area ?? 0);
            if ($capacity <= 0 && ($warehouse->capacity_unit ?? 'sq_ft') === 'sq_ft') {
                $capacity = (float) ($warehouse->capacity ?? 0);
            }
            if ($capacity > 0 && ($validated['storage_unit'] ?? 'sqft') === 'sqft') {
                $requestedEndDate = $validated['end_date']
                    ?? \Carbon\Carbon::parse($validated['start_date'])->addMonths($validated['duration_months'] ?? 1)->toDateString();

                $overlappingSpace = (float) WarehouseBooking::where('warehouse_unit_id', $warehouse->id)
                    ->whereIn('status', ['pending', 'confirmed', 'active'])
                    ->where('start_date', '<', $requestedEndDate)
                    ->where('end_date', '>', $validated['start_date'])
                    ->sum('required_space');

                if ($overlappingSpace + $validated['required_space'] > $capacity) {
                    throw \Illuminate\Validation\ValidationException::withMessages([
                        'required_space' => 'Not enough available space in this warehouse for the selected dates.',
                    ]);
                }
            }

            // Calculate duration in months if not provided
            $durationMonths = $validated['duration_months'] ?? 1;
            if (!$validated['duration_months'] && isset($validated['end_date'])) {
                $startDate = \Carbon\Carbon::parse($validated['start_date']);
                $endDate = \Carbon\Carbon::parse($validated['end_date']);
                $durationMonths = max(1, $startDate->diffInMonths($endDate));
            }

            // Set default end date if not provided
            $endDate = $validated['end_date'] ?? \Carbon\Carbon::parse($validated['start_date'])->addMonths($durationMonths)->toDateString();
            
            // Price the booking on the server. Client-sent amounts are ignored so
            // a tampered request can't change what gets charged.
            $storageUnit = $validated['storage_unit'] ?? 'sqft';
            $requiredSpace = (float) $validated['required_space'];
            $usesSqftRate = (float) ($warehouse->rate_per_sqft ?? 0) > 0;

            if ($usesSqftRate && $storageUnit !== 'sqft') {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'storage_unit' => 'This warehouse is priced per sq ft. Please enter the space in sq ft.',
                ]);
            }
            if ($storageUnit === 'sqft' && (float) $warehouse->total_area > 0 && $requiredSpace > (float) $warehouse->total_area) {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'required_space' => 'Requested space exceeds the warehouse\'s total area.',
                ]);
            }

            $monthlyRate = $warehouse->monthlyRateForSpace($requiredSpace);
            $baseMonthlyRate = (float) ($warehouse->monthly_rate ?? $warehouse->base_price ?? 0);
            // Fulfillment fee is a % of the monthly rate: the booked-space rate
            // for per-sqft listings, the whole-unit rate for legacy listings.
            $feeBase = $usesSqftRate ? $monthlyRate : $baseMonthlyRate;
            $fulfillmentRate = (float) $warehouse->fulfillment_fee_rate > 0
                ? (float) $warehouse->fulfillment_fee_rate / 100
                : 0.15;
            $addOnsCost = ($warehouse->offers_fulfillment && !empty($validated['fulfillment_service']))
                ? round($feeBase * $fulfillmentRate, 2)
                : 0.0;
            $securityDeposit = (float) ($warehouse->security_deposit ?? $baseMonthlyRate * 0.5);
            $setupFee = (float) ($warehouse->setup_fee ?? $baseMonthlyRate * 0.2);
            $taxRate = (float) ($warehouse->tax_rate ?? 0);

            $subtotal = ($monthlyRate + $addOnsCost) * $durationMonths;
            $taxAmount = round($subtotal * $taxRate, 2);
            $totalAmount = round($subtotal + $taxAmount, 2);
            $finalAmount = round($totalAmount + $securityDeposit + $setupFee, 2);

            // Create the booking
            $booking = WarehouseBooking::create([
                'user_id' => Auth::id(),
                'warehouse_unit_id' => $validated['warehouse_id'],
                // booking_reference and tracking_pin are auto-generated by
                // the model's creating() hook.
                'status' => 'pending',
                // NOTE: warehouse_bookings has no currency column at all (it
                // only exists, unused, on warehouse_units) — all pricing here
                // (monthly_rate/total_amount) is LKR-scale, and every read of
                // $booking->currency below correctly falls back to 'LKR' via
                // `?? 'LKR'` since the attribute is always null. Nothing to
                // set here; left as a note so a future currency column
                // doesn't silently get missed by that fallback.
                
                // Company Information
                'company_name' => $validated['company_name'] ?? null,
                'contact_person' => $validated['contact_person'],
                'phone' => $validated['phone'],
                'email' => $validated['email'],
                'company_address' => $validated['company_address'] ?? null,
                'postal_code' => $validated['postal_code'] ?? null,
                'tax_identification_number' => $validated['tax_identification_number'] ?? null,
                
                // Storage Requirements
                'storage_type' => $validated['storage_type'],
                'fulfillment_service' => $validated['fulfillment_service'] ?? false,
                'required_space' => $validated['required_space'],
                'storage_unit' => $storageUnit,
                'goods_type' => $validated['goods_type'] ?? 'General',
                'goods_description' => $validated['goods_description'],
                'quantity' => $validated['quantity'] ?? null,
                'estimated_weight' => $validated['estimated_weight'] ?? null,
                'special_handling_required' => $validated['special_handling_required'] ?? false,
                // These two columns are cast to 'json' on the model, which
                // json_encode()s whatever it's given on save — passing an
                // already-encoded string here would double-encode it and
                // come back as a string (not an array) everywhere it's read,
                // e.g. WarehouseReservationController's is_array() check.
                'special_requirements' => !empty($validated['special_requirements']) ?
                    ['notes' => $validated['special_requirements']] : null,
                'amenities' => $validated['amenities'] ?? null,

                // Duration & Scheduling
                'start_date' => $validated['start_date'],
                'end_date' => $endDate,
                'duration_months' => $durationMonths,
                'access_hours' => $validated['access_hours'] ?? '24/7',
                'special_instructions' => $validated['special_instructions'] ?? null,
                'delivery_pickup_required' => $validated['delivery_pickup_required'] ?? false,
                'delivery_pickup_address' => $validated['delivery_pickup_address'] ?? null,
                
                // Pricing
                'monthly_rate' => $monthlyRate,
                'security_deposit' => $securityDeposit,
                'setup_fee' => $setupFee,
                'add_ons_cost' => $addOnsCost,
                'total_amount' => $totalAmount,
                'tax_amount' => $taxAmount,
                'final_amount' => $finalAmount,
                
                // Payment Information
                'payment_method' => $validated['payment_method'],
                'payment_option' => $validated['payment_option'] ?? null,
                'payment_reference' => $validated['payment_reference'] ?? null,
                'payment_status' => 'pending',
                'transaction_reference' => null,
                'provider' => $validated['payment_method'] === 'Card' ? 'paymentslk' : ($validated['payment_method'] === 'Wallet' ? 'wallet' : null),
                'gateway_order_id' => $validated['payment_method'] === 'Card' ? $this->generateWarehousePaymentOrderId() : null,
                'initiated_at' => $validated['payment_method'] === 'Card' ? now() : null,

                // Additional Fields
                'terms_accepted' => true,
                'insurance_required' => $validated['insurance_required'] ?? false,
                'notes' => $validated['notes'] ?? null,
            ]);

            // Wallet payments are debited inside the same DB transaction as the
            // booking creation above, so an exception anywhere afterwards rolls
            // the debit back too instead of leaving the customer charged for a
            // booking that never actually got created/confirmed. Payments.lk
            // payments are NOT charged here — the booking is created with
            // payment_status 'pending' and the customer is sent to the
            // Payments.lk checkout step (see paymentCheckout()/applyPaymentsLkResult()).
            if ($validated['payment_method'] === 'Wallet') {
                try {
                    $walletTx = $wallets->debit(
                        Auth::user(),
                        (float) $booking->final_amount,
                        'payment',
                        'Warehouse booking #' . $booking->id,
                        'WarehouseBooking',
                        $booking->id
                    );
                } catch (InsufficientWalletBalanceException $e) {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => 'Insufficient wallet balance for this payment.',
                        'errors' => ['payment_method' => ['Insufficient wallet balance for this payment.']],
                    ], 422);
                }

                $booking->markPaymentPaid(null, (string) $walletTx->id, 'wallet');
                $booking->forceFill([
                    'status' => 'confirmed',
                    'confirmed_at' => now(),
                ])->save();
            }

            // Create notification for the warehouse owner/vendor
            Notification::create([
                'user_id' => $warehouse->user_id,
                'type' => 'warehouse_new_booking',
                'data' => [
                    'title' => 'New Warehouse Booking',
                    'message' => "You have received a new warehouse booking request (Ref: {$booking->booking_reference}) from {$validated['contact_person']}.",
                    'unit_name' => $warehouse->name ?? 'N/A',
                    'warehouse_booking_id' => $booking->id,
                    'booking_reference' => $booking->booking_reference,
                    'client_name' => $validated['contact_person'],
                ],
                // Don't set booking_id for warehouse bookings as they use a different table
                'booking_id' => null,
            ]);

            // Commit the transaction
            DB::commit();

            Log::info('Warehouse booking created successfully', [
                'booking_id' => $booking->id,
                'booking_reference' => $booking->booking_reference,
                'user_id' => Auth::id()
            ]);

            $redirectUrl = $validated['payment_method'] === 'Card'
                ? route('warehouse-bookings.paymentslk.checkout', ['booking' => $booking->id])
                : route('warehouse-bookings.summary', $booking->id);

            return response()->json([
                'success' => true,
                'message' => 'Booking created successfully!',
                'booking_id' => $booking->id,
                'booking_reference' => $booking->booking_reference,
                'tracking_pin' => $booking->tracking_pin,
                'redirect' => $redirectUrl,
            ]);

        } catch (\Illuminate\Validation\ValidationException $e) {
            DB::rollBack();
            Log::warning('Warehouse booking validation failed', [
                'user_id' => Auth::id(),
                'errors' => $e->errors(),
                'input' => $request->all()
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Please check the form for errors.',
                'errors' => $e->errors()
            ], 422);

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Warehouse booking creation failed: ' . $e->getMessage(), [
                'user_id' => Auth::id(),
                'warehouse_id' => $request->input('warehouse_id'),
                'error' => $e->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to create booking. Please try again.',
                'error' => config('app.debug') ? $e->getMessage() : 'Internal server error'
            ], 500);
        }
    }

    /**
     * Render the Payments.lk checkout step for a warehouse booking created with
     * payment_method = 'Card'. Mirrors WalletController::checkout().
     */
    public function paymentCheckout(Request $request, WarehouseBooking $booking, PaymentsLkGatewayService $gateway)
    {
        abort_unless(Auth::check() && (int) $booking->user_id === (int) Auth::id(), 403);

        if ($booking->payment_method !== 'Card') {
            abort(404);
        }

        if (!$booking->gateway_order_id) {
            // Safety net: shouldn't normally happen since store() always sets
            // this for Payments.lk bookings, but avoids a hard failure if it does.
            $booking->forceFill(['gateway_order_id' => $this->generateWarehousePaymentOrderId()])->save();
        }

        if ($booking->isCancelled() && !$booking->isPaymentPaid()) {
            return redirect()->route('warehouse-bookings.list')->with('error', 'This booking was cancelled and can no longer be paid.');
        }

        $checkout = $this->buildWarehouseCheckout($gateway, $booking, Auth::user());

        $payload = [
            'booking' => $this->serializeWarehouseBookingForCheckout($booking),
            'checkout' => $checkout,
            'pollingUrl' => route('warehouse-bookings.paymentslk.status', ['booking' => $booking->id]),
            'retryUrl' => route('warehouse-bookings.paymentslk.retry', ['booking' => $booking->id]),
            'bookingListUrl' => route('warehouse-bookings.list'),
        ];

        if ($request->expectsJson()) {
            return response()->json($payload);
        }

        return Inertia::render('Web/home/warehouse/WarehousePaymentCheckout', $payload);
    }

    /**
     * JSON polling endpoint used by the checkout page while waiting for the
     * Payments.lk webhook/return to resolve. Mirrors WalletController::status().
     */
    public function paymentStatus(WarehouseBooking $booking)
    {
        abort_unless(Auth::check() && (int) $booking->user_id === (int) Auth::id(), 403);

        return response()->json(['booking' => $this->serializeWarehouseBookingForCheckout($booking)]);
    }

    /**
     * Retry a failed/cancelled Payments.lk payment for an existing booking: mints
     * a fresh gateway_order_id (Payments.lk order ids can't be reused) and resets
     * the payment state back to pending so the checkout page can try again.
     */
    public function paymentRetry(Request $request, WarehouseBooking $booking)
    {
        abort_unless(Auth::check() && (int) $booking->user_id === (int) Auth::id(), 403);

        if ($booking->payment_method !== 'Card') {
            return response()->json([
                'success' => false,
                'message' => 'Only Payments.lk payments can be retried.',
            ], 422);
        }

        if ($booking->isPaymentPaid()) {
            return response()->json([
                'success' => true,
                'message' => 'This booking is already paid.',
                'redirect' => route('warehouse-bookings.paymentslk.checkout', ['booking' => $booking->id]),
            ]);
        }

        if ($booking->isCancelled()) {
            return response()->json(['success' => false, 'message' => 'This booking was cancelled and can no longer be paid.'], 422);
        }

        $booking->forceFill([
            'payment_status' => WarehouseBooking::PAYMENT_STATUS_PENDING,
            'gateway_order_id' => $this->generateWarehousePaymentOrderId(),
            'gateway_payment_id' => null,
            'gateway_status' => null,
            'failed_at' => null,
            'failure_reason' => null,
            'initiated_at' => now(),
        ])->save();

        $redirectUrl = route('warehouse-bookings.paymentslk.checkout', ['booking' => $booking->id]);

        if ($request->expectsJson()) {
            return response()->json(['success' => true, 'redirect' => $redirectUrl]);
        }

        return redirect($redirectUrl);
    }

    /**
     * Browser return from Payments.lk. The redirect itself proves nothing, so
     * if the webhook hasn't landed yet the checkout is re-read from the API
     * and resolved here; either way the customer ends up on the checkout page
     * that reflects the current state.
     */
    public function handleGatewayReturn(Request $request)
    {
        $orderId = trim((string) $request->query('order_id', ''));
        $booking = WarehouseBooking::where('gateway_order_id', $orderId)->first();

        if (!$booking) {
            return redirect()->route('warehouse-bookings.list')->with('error', 'We could not find that booking payment.');
        }

        if ($booking->isPaymentPending()) {
            $result = app(PaymentsLkGatewayService::class)->fetchResult($booking);
            if ($result !== null) {
                $this->applyResolvedWarehousePaymentStatus($booking, $result);
            }
        }

        return redirect()->route('warehouse-bookings.paymentslk.checkout', ['booking' => $booking->id]);
    }

    public function handleGatewayCancel(Request $request)
    {
        $orderId = trim((string) $request->query('order_id', ''));
        $booking = WarehouseBooking::where('gateway_order_id', $orderId)->first();

        if ($booking && $booking->isPaymentPending()) {
            $booking->markPaymentFailed('Cancelled by customer at Payments.lk.');
        }

        return redirect()->route('warehouse-bookings.list')->with('error', 'Payment cancelled.');
    }

    /** Called by PaymentsLkWebhookController for WHP-* references. */
    public function applyPaymentsLkResult(array $result): void
    {
        $booking = WarehouseBooking::where('gateway_order_id', $result['orderId'])->first();
        if (!$booking) {
            Log::warning('Payments.lk warehouse webhook: unknown order', ['order_id' => $result['orderId']]);

            return;
        }

        $this->applyResolvedWarehousePaymentStatus($booking, $result);
    }

    private function applyResolvedWarehousePaymentStatus(WarehouseBooking $booking, array $result): void
    {
        $gateway = app(PaymentsLkGatewayService::class);

        DB::transaction(function () use ($gateway, $booking, $result) {
            $locked = WarehouseBooking::where('id', $booking->id)->lockForUpdate()->first();
            if (!$locked || $locked->isPaymentPaid()) {
                return; // idempotent — already applied
            }

            $callbackLog = is_array($locked->callback_payload) ? $locked->callback_payload : [];
            $callbackLog[] = ['at' => now()->toIso8601String(), 'result' => $result];
            $locked->update(['callback_payload' => $callbackLog, 'last_notified_at' => now()]);

            $validation = $gateway->validateAgainstExpected($result, [
                'orderId' => (string) $locked->gateway_order_id,
                'amount' => (float) $locked->final_amount,
                'currency' => (string) ($locked->currency ?? 'LKR'),
            ]);

            if (!$validation['isValid']) {
                Log::error('Payments.lk: warehouse result rejected', ['order_id' => $locked->gateway_order_id, 'reason' => $validation['reason']]);
                $locked->markPaymentFailed('Payment result mismatch: ' . $validation['reason']);
                return;
            }

            if ($result['status'] === PaymentsLkGatewayService::STATUS_PAID) {
                $locked->markPaymentPaid($result['paymentId'] ?: null, null, $result['status']);
                // A late payment must not revive a cancelled or finished booking.
                if ($locked->status === 'pending') {
                    $locked->forceFill([
                        'status' => 'confirmed',
                        'confirmed_at' => now(),
                    ])->save();
                }
            } elseif (in_array($result['status'], [PaymentsLkGatewayService::STATUS_FAILED, PaymentsLkGatewayService::STATUS_EXPIRED], true)) {
                $locked->markPaymentFailed(
                    $result['message'] !== '' ? $result['message'] : "Payments.lk status: {$result['status']}",
                    $result['status']
                );
            }
            // pending: nothing to do yet.
        });
    }

    private function buildWarehouseCheckout(PaymentsLkGatewayService $gateway, WarehouseBooking $booking, $user): array
    {
        return $gateway->checkoutFor($booking, [
            'orderId' => (string) $booking->gateway_order_id,
            'amount' => (float) $booking->final_amount,
            'currency' => (string) ($booking->currency ?? 'LKR'),
            'description' => 'Warehouse booking #' . $booking->booking_reference,
            'successUrl' => route('warehouse-bookings.paymentslk.return', ['order_id' => $booking->gateway_order_id]),
            'cancelUrl' => route('warehouse-bookings.paymentslk.cancel', ['order_id' => $booking->gateway_order_id]),
            'customerName' => (string) ($booking->contact_person ?: ($user->name ?? 'Customer')),
            'customerEmail' => (string) ($booking->email ?: ($user->email ?? '')),
            'customerPhone' => (string) ($booking->phone ?: ''),
        ]);
    }

    private function serializeWarehouseBookingForCheckout(WarehouseBooking $booking): array
    {
        $booking->loadMissing('warehouseUnit');

        return [
            'id' => $booking->id,
            'bookingReference' => (string) $booking->booking_reference,
            'amount' => (float) $booking->final_amount,
            'status' => (string) $booking->payment_status,
            'bookingStatus' => (string) $booking->status,
            'orderId' => (string) ($booking->gateway_order_id ?? ''),
            'gatewayStatus' => (string) ($booking->gateway_status ?? ''),
            'failureReason' => (string) ($booking->failure_reason ?? ''),
            'warehouseName' => optional($booking->warehouseUnit)->name,
            'startDate' => optional($booking->start_date)?->toDateString(),
            'endDate' => optional($booking->end_date)?->toDateString(),
        ];
    }

    private function generateWarehousePaymentOrderId(): string
    {
        // Deliberately NOT the "WHS-" prefix used by booking_reference
        // (BookingReferenceGenerator::forWarehouse()) — this is the Payments.lk
        // *payment* order id, a separate identifier space, and using a
        // visually distinct prefix avoids any ambiguity between the two.
        return 'WHP-' . now()->format('ymd') . '-' . strtoupper(Str::random(8));
    }

    /**
     * Display booking summary/confirmation
     */
    public function summary($bookingId = null)
    {
        if ($bookingId) {
            $booking = WarehouseBooking::with(['warehouseUnit', 'user'])
                ->where('id', $bookingId)
                ->where('user_id', Auth::id())
                ->firstOrFail();

            return Inertia::render('Web/home/warehouse/WarehouseSummary', [
                'booking' => $booking
            ]);
        }

        return Inertia::render('Web/home/warehouse/WarehouseSummary');
    }

    /**
     * Display user's booking list
     */
    public function list()
    {
        $bookings = WarehouseBooking::with(['warehouseUnit'])
            ->where('user_id', Auth::id())
            ->orderBy('created_at', 'desc')
            ->paginate(10);

        return Inertia::render('Web/components/warehouseBooking/bookingList', [
            'bookings' => $bookings
        ]);
    }

    /**
     * Show specific booking details
     */
    public function show($id)
    {
        $booking = WarehouseBooking::with(['warehouseUnit', 'user'])
            ->where('id', $id)
            ->where('user_id', Auth::id())
            ->firstOrFail();

        return Inertia::render('Web/components/warehouseBooking/bookingDetails', [
            'booking' => $booking
        ]);
    }

    /**
     * Cancel a booking
     */
    public function cancel($id)
    {
        $booking = WarehouseBooking::where('id', $id)
            ->where('user_id', Auth::id())
            ->where('status', '!=', 'cancelled')
            ->firstOrFail();

        $booking->update(['status' => 'cancelled']);

        return response()->json([
            'success' => true,
            'message' => 'Booking cancelled successfully!'
        ]);
    }

    /**
     * Get all warehouse units for public API
     * 
     * @return \Illuminate\Http\JsonResponse
     */
    public function getWarehouseUnits()
    {
        try {
            $warehouses = WarehouseUnit::query()
                ->approved()
                ->active()
                ->with([
                    'mainImage',
                    'amenities' => function ($q) {
                        $q->available();
                    },
                ])
                ->orderBy('created_at', 'desc')
                ->limit(50)
                ->get()
                ->map(function (WarehouseUnit $unit) {
                    return [
                        'id' => $unit->id,
                        'name' => $unit->name,
                        'address' => $unit->address,
                        'total_area' => $unit->total_area,
                        'capacity' => $unit->capacity,
                        'capacity_unit' => $unit->capacity_unit,
                        'type' => $unit->type,
                        'monthly_rate' => $unit->monthly_rate,
                        'rate_per_sqft' => $unit->rate_per_sqft,
                        'base_price' => $unit->base_price,
                        'currency' => $unit->currency ?? 'LKR',
                        'is_available' => $unit->is_available,
                        'is_active' => $unit->is_active,
                        'main_image' => optional($unit->mainImage)->url,
                        'primary_image_url' => optional($unit->mainImage)->url,
                        'amenities' => $unit->amenities->pluck('name')->values()->all(),
                        'available_from' => optional($unit->available_from)?->toDateString(),
                        'available_until' => optional($unit->available_until)?->toDateString(),
                    ];
                });

            return response()->json($warehouses);

        } catch (\Exception $e) {
            Log::error('Error fetching warehouse units: ' . $e->getMessage(), [
                'error' => $e->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch warehouse units.',
                'error' => config('app.debug') ? $e->getMessage() : 'Internal server error'
            ], 500);
        }
    }

    /**
     * Get warehouse unit details for API endpoint
     * 
     * @param int $id Warehouse unit ID
     * @return \Illuminate\Http\JsonResponse
     */
    public function getWarehouseUnit($id)
    {
        try {
            $warehouse = WarehouseUnit::query()
                ->where('id', $id)
                ->active()
                ->approved()
                ->with(['amenities', 'images', 'currentApproval'])
                ->first();

            if (!$warehouse) {
                return response()->json([
                    'success' => false,
                    'message' => 'Warehouse not found or not available.'
                ], 404);
            }

            $warehouseData = [
                'id' => $warehouse->id,
                'name' => $warehouse->name,
                'description' => $warehouse->description,
                'address' => $warehouse->address,
                'type' => $warehouse->type,
                'total_area' => $warehouse->total_area,
                'capacity' => $warehouse->capacity,
                'base_price' => $warehouse->base_price,
                'monthly_rate' => $warehouse->monthly_rate,
                'rate_per_sqft' => $warehouse->rate_per_sqft,
                'security_deposit' => $warehouse->security_deposit,
                'setup_fee' => $warehouse->setup_fee,
                'tax_rate' => $warehouse->tax_rate,
                'offers_fulfillment' => (bool) $warehouse->offers_fulfillment,
                'fulfillment_fee_rate' => $warehouse->fulfillment_fee_rate,
                'services' => $warehouse->services ?? [],
                'pricing_model' => $warehouse->pricing_model,
                'currency' => $warehouse->currency,
                'amenities' => $warehouse->amenities?->map(function ($amenity) {
                    return [
                        'name' => $amenity->name,
                        'description' => $amenity->description,
                        'is_available' => (bool) ($amenity->is_available ?? true),
                    ];
                })->values()->all() ?? [],
                'images' => $warehouse->images?->map(function ($image) {
                    return $image->only(['id', 'path', 'type', 'is_active']);
                })->values()->all() ?? [],
                'access_hours' => $warehouse->operating_hours ?? $warehouse->access_hours ?? '24/7',
                'contact_info' => [
                    'person' => $warehouse->contact_person,
                    'phone' => $warehouse->contact_phone,
                    'email' => $warehouse->contact_email,
                ],
                'is_active' => $warehouse->is_active,
                'current_status' => $warehouse->currentApproval?->status ?? 'pending',
            ];

            return response()->json([
                'success' => true,
                'data' => $warehouseData
            ]);

        } catch (\Exception $e) {
            Log::error('Error fetching warehouse unit: ' . $e->getMessage(), [
                'warehouse_id' => $id,
                'error' => $e->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch warehouse details.',
                'error' => config('app.debug') ? $e->getMessage() : 'Internal server error'
            ], 500);
        }
    }

    /**
     * Calculate available warehouse space for given timeframe
     */
    public function getWarehouseAvailability(Request $request, int $id)
    {
        try {
            $warehouse = WarehouseUnit::query()
                ->where('id', $id)
                ->active()
                ->approved()
                ->first();

            if (!$warehouse) {
                return response()->json([
                    'success' => false,
                    'message' => 'Warehouse not found or not available.'
                ], 404);
            }

            $validated = Validator::make($request->all(), [
                'start_date' => 'required|date',
                'end_date' => 'nullable|date|after_or_equal:start_date',
                'duration_months' => 'nullable|integer|min:1|max:120',
            ])->validate();

            $startDate = Carbon::parse($validated['start_date']);

            if (!empty($validated['end_date'])) {
                $endDate = Carbon::parse($validated['end_date']);
                $durationMonths = (int) ($validated['duration_months'] ?? max(1, $startDate->diffInMonths($endDate) ?: 1));
            } else {
                $durationMonths = (int) ($validated['duration_months'] ?? 1);
                $endDate = (clone $startDate)->addMonths($durationMonths);
            }

            $overlapQuery = WarehouseBooking::query()
                ->where('warehouse_unit_id', $warehouse->id)
                ->whereIn('status', ['pending', 'confirmed', 'active'])
                ->where(function ($query) use ($startDate, $endDate) {
                    $query->where(function ($openEnded) use ($startDate, $endDate) {
                        $openEnded->whereNull('end_date')
                            ->where('start_date', '<=', $endDate);
                    })->orWhere(function ($bounded) use ($startDate, $endDate) {
                        $bounded->whereNotNull('end_date')
                            ->where('start_date', '<=', $endDate)
                            ->where('end_date', '>=', $startDate);
                    });
                });

            $bookedSpace = (float) (clone $overlapQuery)->sum('required_space');
            $activeBookings = (int) (clone $overlapQuery)->count();

            $totalSpace = (float) ($warehouse->total_area ?? 0);
            $availableSpace = max($totalSpace - $bookedSpace, 0);

            return response()->json([
                'success' => true,
                'warehouse_id' => $warehouse->id,
                'total_space' => round($totalSpace, 2),
                'booked_space' => round($bookedSpace, 2),
                'available_space' => round($availableSpace, 2),
                'active_bookings_count' => $activeBookings,
                'timeframe' => [
                    'start_date' => $startDate->toDateString(),
                    'end_date' => $endDate->toDateString(),
                    'duration_months' => $durationMonths,
                ],
            ]);

        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid availability request.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Exception $e) {
            Log::error('Failed to calculate warehouse availability', [
                'warehouse_id' => $id,
                'request' => $request->all(),
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to determine availability. Please try again later.',
                'error' => config('app.debug') ? $e->getMessage() : 'Internal server error'
            ], 500);
        }
    }

    /**
     * Toggle warehouse like/unlike
     */
    public function toggleLike(Request $request)
    {
        if (!Auth::check()) {
            return response()->json([
                'success' => false,
                'message' => 'Please Sign in to add to wishlist'
            ], 401);
        }

        $request->validate([
            'warehouse_id' => 'required|exists:warehouse_units,id'
        ]);

        $userId = Auth::id();
        $warehouseId = $request->warehouse_id;

        try {
            $existingLike = WarehouseLike::where('user_id', $userId)
                ->where('warehouse_unit_id', $warehouseId)
                ->first();

            if ($existingLike) {
                // Unlike
                $existingLike->delete();
                $isLiked = false;
                $message = 'Removed from wishlist';
            } else {
                // Like
                WarehouseLike::create([
                    'user_id' => $userId,
                    'warehouse_unit_id' => $warehouseId
                ]);
                $isLiked = true;
                $message = 'Added to wishlist';
            }

            $wishlistPayload = $this->buildWishlistPayload($userId);

            return response()->json([
                'success' => true,
                'message' => $message,
                'is_liked' => $isLiked,
                'likedWarehouseIds' => $wishlistPayload['likedIds']->values()->all(),
                'wishlist' => $wishlistPayload['wishlist'],
                'likedCount' => $wishlistPayload['likedIds']->count(),
            ]);

        } catch (\Exception $e) {
            Log::error('Error toggling warehouse like: ' . $e->getMessage(), [
                'user_id' => $userId,
                'warehouse_id' => $warehouseId,
                'error' => $e->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to update wishlist'
            ], 500);
        }
    }

    protected function buildWishlistPayload(int $userId): array
    {
        $likes = WarehouseLike::where('user_id', $userId)
            ->latest()
            ->with(['warehouseUnit' => function ($query) {
                $query
                    ->approved()
                    ->active()
                    ->with(['mainImage', 'amenities' => function ($amenityQuery) {
                        $amenityQuery->available();
                    }])
                    ->withAvg('reviews', 'rating')
                    ->withCount(['reviews', 'likes']);
            }])
            ->get();

        $likedIds = $likes->pluck('warehouse_unit_id')->map(function ($id) {
            return (int) $id;
        });

        $wishlist = $likes
            ->filter(function (WarehouseLike $like) {
                return $like->warehouseUnit !== null;
            })
            ->map(function (WarehouseLike $like) {
                return $this->formatWarehouseUnitSummary($like->warehouseUnit, [
                    'is_liked' => true,
                    'liked_at' => optional($like->created_at)?->toDateTimeString(),
                ]);
            })
            ->values();

        return [
            'likedIds' => $likedIds,
            'wishlist' => $wishlist->toArray(),
        ];
    }

    protected function formatWarehouseUnitSummary(WarehouseUnit $unit, array $overrides = []): array
    {
        $city = trim(Str::afterLast($unit->address, ','));

        return array_merge([
            'id' => $unit->id,
            'name' => $unit->name,
            'type' => $unit->type,
            'address' => $unit->address,
            'city' => $city ?: $unit->address,
            'total_area' => $unit->total_area,
            'capacity' => $unit->capacity,
            'capacity_unit' => $unit->capacity_unit,
            'base_price' => $unit->base_price,
            'monthly_rate' => $unit->monthly_rate,
            'rate_per_sqft' => $unit->rate_per_sqft,
            'security_deposit' => $unit->security_deposit,
            'currency' => $unit->currency ?? 'LKR',
            'available_from' => optional($unit->available_from)?->toDateString(),
            'available_until' => optional($unit->available_until)?->toDateString(),
            'avg_rating' => round((float) ($unit->reviews_avg_rating ?? 0), 2),
            'reviews_count' => (int) ($unit->reviews_count ?? 0),
            'likes_count' => (int) ($unit->likes_count ?? 0),
            'amenities' => $unit->amenities->pluck('name')->unique()->values()->all(),
            'main_image' => optional($unit->mainImage)->url,
        ], $overrides);
    }

    /**
     * Store a warehouse review
     */
    public function storeReview(Request $request)
    {
        try {
            $validated = $request->validate([
                'warehouse_unit_id' => 'required|exists:warehouse_units,id',
                'rating' => 'required|integer|min:1|max:5',
                'comment' => 'required|string|max:1000',
                'pros' => 'nullable|string|max:500',
                'cons' => 'nullable|string|max:500',
                'stay_duration' => 'nullable|string|max:100',
            ]);

            // Check if user has already reviewed this warehouse
            $existingReview = WarehouseReview::where('warehouse_unit_id', $validated['warehouse_unit_id'])
                ->where('user_id', Auth::id())
                ->first();

            if ($existingReview) {
                return response()->json([
                    'success' => false,
                    'message' => 'You have already reviewed this warehouse.'
                ], 422);
            }

            // Create the review
            WarehouseReview::create([
                'warehouse_unit_id' => $validated['warehouse_unit_id'],
                'user_id' => Auth::id(),
                'rating' => $validated['rating'],
                'comment' => $validated['comment'],
                'pros' => $validated['pros'],
                'cons' => $validated['cons'],
                'stay_duration' => $validated['stay_duration'],
            ]);

            Log::info('Warehouse review created successfully', [
                'warehouse_unit_id' => $validated['warehouse_unit_id'],
                'user_id' => Auth::id(),
                'rating' => $validated['rating']
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Review submitted successfully!'
            ]);

        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Please check the form for errors.',
                'errors' => $e->errors()
            ], 422);

        } catch (\Exception $e) {
            Log::error('Warehouse review creation failed: ' . $e->getMessage(), [
                'warehouse_unit_id' => $request->input('warehouse_unit_id'),
                'user_id' => Auth::id(),
                'error' => $e->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to submit review. Please try again.'
            ], 500);
        }
    }
}