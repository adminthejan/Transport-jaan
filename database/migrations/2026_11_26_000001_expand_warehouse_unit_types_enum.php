<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE warehouse_units MODIFY type ENUM(
                'cold_storage', 'dry_storage', 'climate_controlled', 'hazmat_storage',
                'bonded_warehouse', 'open_yard', 'general_warehouse',
                'distribution_center', 'fulfillment_center', 'smart_warehouse'
            ) DEFAULT 'general_warehouse'");
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE warehouse_units MODIFY type ENUM(
                'general_warehouse', 'bonded_warehouse', 'cold_storage',
                'distribution_center', 'fulfillment_center', 'smart_warehouse'
            ) DEFAULT 'general_warehouse'");
        }
    }
};

