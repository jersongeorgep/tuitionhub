<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('schools', function (Blueprint $table) {
            $table->string('country', 64)->default('Qatar')->after('state');
            $table->string('currency', 8)->default('QAR')->after('country');
        });

        Schema::table('plans', function (Blueprint $table) {
            $table->string('currency', 8)->default('QAR')->after('price_inr');
        });

        Schema::table('school_licenses', function (Blueprint $table) {
            $table->string('currency', 8)->default('QAR')->after('contract_amount_inr');
        });

        Schema::table('fee_invoices', function (Blueprint $table) {
            $table->string('currency', 8)->default('QAR')->after('amount_inr');
        });
    }

    public function down(): void
    {
        Schema::table('fee_invoices', function (Blueprint $table) {
            $table->dropColumn('currency');
        });
        Schema::table('school_licenses', function (Blueprint $table) {
            $table->dropColumn('currency');
        });
        Schema::table('plans', function (Blueprint $table) {
            $table->dropColumn('currency');
        });
        Schema::table('schools', function (Blueprint $table) {
            $table->dropColumn(['country', 'currency']);
        });
    }
};
