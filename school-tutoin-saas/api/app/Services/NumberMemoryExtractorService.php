<?php

namespace App\Services;

use App\Models\Chapter;

class NumberMemoryExtractorService
{
    /**
     * Extracts all Years, Percentages, Measurements, Fractions, Currencies & Key Numbers
     * from a chapter's paragraphs to power the "Memorise Years & Numbers" trainer.
     */
    public function extractForChapter(Chapter $chapter): array
    {
        $facts = [];
        $seen = [];

        foreach ($chapter->paragraphs as $paragraph) {
            $sentences = preg_split('/(?<=[.!?])\s+/', trim((string) $paragraph->body_text)) ?: [];

            foreach ($sentences as $sentence) {
                $sentence = trim($sentence);
                if ($sentence === '') {
                    continue;
                }

                // Match years (1000-2099), percentages, fractions, currency amounts, or numbers with units
                $pattern = '/\b((?:1[0-9]{3}|20[0-9]{2})|\d+(?:\.\d+)?\s?%|\d+\/\d+|\d+(?:,\d{3})*(?:\.\d+)?\s?(?:QAR|USD|INR|km|m|cm|kg|g|ml|L|°C|days?|hours?|minutes?|seconds?|years?|months?|weeks?|riyal|riyals|dirhams?|percent)?)\b/i';

                if (preg_match_all($pattern, $sentence, $matches)) {
                    foreach ($matches[0] as $rawMatch) {
                        $value = trim($rawMatch);
                        if ($value === '' || strlen($value) > 24) {
                            continue;
                        }
                        // Skip single standalone article-like tiny numbers unless paired with unit/fraction/%
                        if (ctype_digit($value) && (int) $value < 2) {
                            continue;
                        }

                        $dedupeKey = strtolower($value).'|'.$paragraph->id;
                        if (isset($seen[$dedupeKey])) {
                            continue;
                        }
                        $seen[$dedupeKey] = true;

                        $kind = $this->classify($value);
                        $masked = preg_replace('/'.preg_quote($value, '/').'/', '_____', $sentence, 1) ?: $sentence;

                        $facts[] = [
                            'id' => count($facts) + 1,
                            'paragraph_id' => $paragraph->id,
                            'page_number' => $paragraph->page_number,
                            'value' => $value,
                            'kind' => $kind,
                            'context_sentence' => $sentence,
                            'masked_sentence' => $masked,
                            'memory_tip' => $this->buildMnemonic($value, $kind, $sentence),
                            'options' => $this->buildDistractors($value, $kind),
                        ];
                    }
                }
            }
        }

        // If a purely literary paragraph had no explicit digits, provide helpful chapter numerical anchors
        if ($facts === []) {
            $facts[] = [
                'id' => 1,
                'paragraph_id' => $chapter->paragraphs->first()?->id,
                'page_number' => $chapter->paragraphs->first()?->page_number ?? 1,
                'value' => (string) max(1, $chapter->chapter_number),
                'kind' => 'count',
                'context_sentence' => "This is Chapter {$chapter->chapter_number} ({$chapter->title}), containing {$chapter->paragraphs->count()} main paragraphs.",
                'masked_sentence' => "This is Chapter _____ ({$chapter->title}), containing {$chapter->paragraphs->count()} main paragraphs.",
                'memory_tip' => "Link Chapter {$chapter->chapter_number} directly to the title \"{$chapter->title}\".",
                'options' => $this->buildDistractors((string) max(1, $chapter->chapter_number), 'count'),
            ];
        }

        return array_slice($facts, 0, 12);
    }

    private function classify(string $value): string
    {
        if (preg_match('/^(1[0-9]{3}|20[0-9]{2})$/', $value)) {
            return 'year';
        }
        if (str_contains($value, '%')) {
            return 'percentage';
        }
        if (str_contains($value, '/')) {
            return 'fraction';
        }
        if (preg_match('/QAR|USD|INR|riyal|dirham/i', $value)) {
            return 'currency';
        }
        if (preg_match('/°C|km|cm|kg|ml|days?|hours?|minutes?|years?/i', $value)) {
            return 'measurement';
        }

        return 'number';
    }

    private function buildMnemonic(string $value, string $kind, string $sentence): string
    {
        return match ($kind) {
            'year' => 'Split the year '.$value.' into two pairs: '.substr($value, 0, 2).' — '.substr($value, 2, 2).' and picture the event in your mind.',
            'percentage' => 'Visualize a 100-square grid with '.$value.' shaded bright green.',
            'fraction' => 'Picture a flatbread cut into equal slices showing '.$value.'.',
            'currency' => 'Imagine counting '.$value.' in notes/coins at a Doha shop.',
            default => 'Say "'.$value.'" aloud 3 times while linking it to the keyword in: "'.mb_substr($sentence, 0, 68).'..."',
        };
    }

    private function buildDistractors(string $value, string $kind): array
    {
        $options = [$value];

        if ($kind === 'year' && ctype_digit($value)) {
            $y = (int) $value;
            $options = [(string) $y, (string) ($y - 5), (string) ($y + 4), (string) ($y + 10)];
        } elseif ($kind === 'percentage' && preg_match('/(\d+)/', $value, $m)) {
            $n = (int) $m[1];
            $options = ["{$n}%", max(1, $n - 10).'%', min(100, $n + 8).'%', max(2, $n - 4).'%'];
        } elseif ($kind === 'fraction' && preg_match('/(\d+)\/(\d+)/', $value, $m)) {
            $num = (int) $m[1];
            $den = (int) $m[2];
            $options = ["{$num}/{$den}", "{$num}/".($den + 1), ($num + 1)."/{$den}", "{$num}/".max(2, $den + 2)];
        } elseif (preg_match('/^(\d+)(.*)$/', $value, $m)) {
            $n = (int) $m[1];
            $suffix = $m[2];
            $options = [
                $n.$suffix,
                max(1, $n + 5).$suffix,
                max(2, $n + 12).$suffix,
                max(1, $n > 3 ? $n - 2 : $n + 3).$suffix,
            ];
        }

        $options = array_values(array_unique($options));
        sort($options);

        return $options;
    }
}
