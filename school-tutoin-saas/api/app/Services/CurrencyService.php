<?php

namespace App\Services;

class CurrencyService
{
    /**
     * Multi-currency table anchored to QAR (Qatari Riyal) as base platform currency
     * for Qatar & GCC international schools.
     */
    public const SUPPORTED = [
        'QAR' => ['code' => 'QAR', 'symbol' => 'QAR', 'name' => 'Qatari Riyal', 'rate_from_qar' => 1.0, 'flag' => '🇶🇦'],
        'USD' => ['code' => 'USD', 'symbol' => '$', 'name' => 'US Dollar', 'rate_from_qar' => 0.2747, 'flag' => '🇺🇸'],
        'AED' => ['code' => 'AED', 'symbol' => 'AED', 'name' => 'UAE Dirham', 'rate_from_qar' => 1.008, 'flag' => '🇦🇪'],
        'SAR' => ['code' => 'SAR', 'symbol' => 'SAR', 'name' => 'Saudi Riyal', 'rate_from_qar' => 1.03, 'flag' => '🇸🇦'],
        'GBP' => ['code' => 'GBP', 'symbol' => '£', 'name' => 'British Pound', 'rate_from_qar' => 0.217, 'flag' => '🇬🇧'],
        'INR' => ['code' => 'INR', 'symbol' => '₹', 'name' => 'Indian Rupee', 'rate_from_qar' => 23.0, 'flag' => '🇮🇳'],
    ];

    public static function all(): array
    {
        return array_values(self::SUPPORTED);
    }

    public static function convertFromQar(float|int $amountQar, string $targetCode = 'QAR'): float
    {
        $code = strtoupper($targetCode);
        $rate = self::SUPPORTED[$code]['rate_from_qar'] ?? 1.0;

        return round($amountQar * $rate, 2);
    }
}
