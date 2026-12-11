<?php

namespace Database\Seeders;

use App\Models\User;
// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            // Reference data used by the courier country pickers — must run
            // before anyone tries to create an international shipment.
            LocationCountrySeeder::class ,

            // User seeders (must run first)
            SuperAdminSeeder::class ,
            DemoUsersSeeder::class ,
            VendorUsersSeeder::class ,
            DriverSeeder::class ,

            // Vehicle Category & Vehicle seeders
            VehicleCategorySeeder::class ,
            VehicleSeeder::class ,
            LandVehicleSpecSeeder::class ,
            AirVehicleSpecSeeder::class ,
            SeaVehicleSpecSeeder::class ,

            // Vehicle related data
            VehicleMediaSeeder::class ,

            // Extra demo Land/Air/Sea vehicles — VehicleSeeder above only
            // ships 3 per type, not enough to see the list pages' grid,
            // pagination, sort, or filters actually doing anything.
            DummyVehicleSeeder::class ,

            VehicleDocumentSeeder::class ,
            VehicleCrewSeeder::class ,
            VehicleFeaturePricingSeeder::class ,
            VehiclePolicySeeder::class ,
            VehicleMaintenanceSeeder::class ,
            VehicleReviewSeeder::class ,
            VehicleLikeSeeder::class ,

            // Units
            UnitSeeder::class ,

            // Bookings
            BookingSeeder::class ,
            BookingScheduleSeeder::class ,
            BookingAddonSeeder::class ,
            //     BookingPaymentSeeder::class,
            BookingCustomerSeeder::class ,

            // Freight & Flight
            FreightQuoteSeeder::class ,
            FlightBookingSeeder::class ,

            // Bus & Train
            BusStationSeeder::class ,
            BusSeeder::class ,
            BusScheduleSeeder::class ,
            BusBookingSeeder::class ,

            TrainStationSeeder::class ,
            TrainSeeder::class ,
            TrainScheduleSeeder::class ,
            TrainBookingSeeder::class ,

            // Warehouse
            WarehouseUnitSeeder::class ,

            // Service Categories for vendor registration
            ServiceCategorySeeder::class ,
            VendorUsersSeeder::class ,

            // Service-scoped RBAC
            CourierRbacSeeder::class ,
            SuperAdminCourierRbacSeeder::class ,
            LocationDataSeeder::class ,

            // Must be last: aligns vendor profiles/registrations and the
            // ownership of every dummy data set with the vendor accounts.
            VendorDataTallySeeder::class ,
            VendorBookingTallySeeder::class ,

            // Curated history for client@gmail.com across every client
            // dashboard (vehicle, tickets, warehouse, courier, wallet).
            ClientDashboardDemoSeeder::class ,
        ]);

        // Safety net for fresh installs: BusSeeder/TrainSeeder run before the
        // vendor_id column's data-migration ever sees vendor@example.com exist
        // (DemoUsersSeeder runs first, but the migration itself ran earlier
        // still, before any seeder). Catch any still-unowned fleet here so
        // the vendor dashboard always has real data to show.
        $vendorId = User::where('email', 'vendor@example.com')->value('id');
        if ($vendorId) {
            \App\Models\Bus::whereNull('vendor_id')->update(['vendor_id' => $vendorId]);
            \App\Models\Train::whereNull('vendor_id')->update(['vendor_id' => $vendorId]);
        }
    }
}