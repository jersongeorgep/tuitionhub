<?php

namespace App\Services;

use App\Models\Chapter;
use App\Models\Paragraph;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class TutorService
{
    /**
     * Curriculum-grounded Personal AI Learning Companion.
     * Always answers at the student's grade level using ONLY the approved chapter content.
     */
    public function answer(User $student, Chapter $chapter, string $question, ?int $paragraphId = null, string $language = 'en'): array
    {
        $chapter->loadMissing(['textbookVersion.textbook', 'paragraphs.wordSpans']);
        $gradeLevel = $student->grade_level ?: ($chapter->textbookVersion?->textbook?->grade_level ?? 'Class 4');
        $paragraph = $paragraphId
            ? $chapter->paragraphs->firstWhere('id', $paragraphId)
            : $chapter->paragraphs->first();

        // Optional live Gemini response grounded strictly in the approved chapter
        if (env('GEMINI_API_KEY')) {
            $live = $this->tryGeminiTutor($gradeLevel, $chapter, $paragraph, $question, $language);
            if ($live !== null) {
                return $live;
            }
        }

        // Deterministic curriculum-grounded companion (zero-latency, works offline/locally)
        $lowerQ = Str::lower($question);
        $spans = $paragraph ? $paragraph->wordSpans : $chapter->paragraphs->flatMap->wordSpans;

        // 1. Check if asking about a specific word from this chapter
        foreach ($spans as $span) {
            if (str_contains($lowerQ, Str::lower($span->surface_word)) || str_contains($lowerQ, Str::lower($span->lemma))) {
                $ar = $span->translations['ar'] ?? null;
                $ml = $span->translations['ml'] ?? null;
                $hi = $span->translations['hi'] ?? null;
                $reply = "In \"{$chapter->title}\", **{$span->surface_word}** ({$span->ipa_phonetic}) means: {$span->meaning_en}";
                if ($ar) {
                    $reply .= "\n\n• **Arabic:** {$ar}";
                }
                if ($ml) {
                    $reply .= "\n• **Malayalam:** {$ml}";
                }
                if ($hi) {
                    $reply .= "\n• **Hindi:** {$hi}";
                }
                if ($span->simple_example) {
                    $reply .= "\n• **Easy Example:** \"{$span->simple_example}\"";
                }

                return [
                    'reply' => $reply,
                    'grade_adapted_for' => $gradeLevel,
                    'grounded_source' => $paragraph ? "Paragraph {$paragraph->order_index} (Page {$paragraph->page_number})" : $chapter->title,
                    'follow_up_prompts' => [
                        'Give me another everyday example',
                        'Explain this paragraph in simple English',
                        'Quiz me on this paragraph',
                    ],
                ];
            }
        }

        // 2. "Explain in Arabic" or "Explain in Malayalam" regional language request
        if (str_contains($lowerQ, 'arabic') || $language === 'ar') {
            $wordLines = $spans->take(4)->map(fn ($w) => "• **{$w->surface_word}** = ".($w->translations['ar'] ?? $w->meaning_en))->implode("\n");
            $simple = $paragraph?->simple_explanation ?: $chapter->summary;

            return [
                'reply' => "Here is a {$gradeLevel}-friendly explanation with Arabic key vocabulary from **{$chapter->title}**:\n\n{$simple}\n\n**Key Arabic Words in this paragraph:**\n{$wordLines}",
                'grade_adapted_for' => $gradeLevel,
                'grounded_source' => $paragraph ? "Paragraph {$paragraph->order_index} (Page {$paragraph->page_number})" : $chapter->title,
                'follow_up_prompts' => [
                    'Explain this paragraph in simple English',
                    'Give me another everyday example',
                    'Quiz me on this paragraph',
                ],
            ];
        }

        if (str_contains($lowerQ, 'malayalam') || $language === 'ml') {
            $wordLines = $spans->take(4)->map(fn ($w) => "• **{$w->surface_word}** = ".($w->translations['ml'] ?? $w->meaning_en))->implode("\n");
            $simple = $paragraph?->simple_explanation ?: $chapter->summary;

            return [
                'reply' => "Here is a {$gradeLevel}-friendly explanation with Malayalam key words from **{$chapter->title}**:\n\n{$simple}\n\n**Key Malayalam Words in this paragraph:**\n{$wordLines}",
                'grade_adapted_for' => $gradeLevel,
                'grounded_source' => $paragraph ? "Paragraph {$paragraph->order_index} (Page {$paragraph->page_number})" : $chapter->title,
                'follow_up_prompts' => [
                    'Explain this paragraph in simple English',
                    'Give me another everyday example',
                    'Quiz me on this paragraph',
                ],
            ];
        }

        // 3. "Give me another example"
        if (str_contains($lowerQ, 'example')) {
            $examples = $spans->take(3)->map(fn ($w) => "• **{$w->surface_word}:** \"{$w->simple_example}\"")->implode("\n");
            $concept = $chapter->key_concepts[0] ?? $chapter->summary;

            return [
                'reply' => "Sure! Here are everyday {$gradeLevel} examples connected to **{$chapter->title}**:\n\n{$examples}\n\n**Think about this:** {$concept}",
                'grade_adapted_for' => $gradeLevel,
                'grounded_source' => $paragraph ? "Paragraph {$paragraph->order_index} (Page {$paragraph->page_number})" : $chapter->title,
                'follow_up_prompts' => [
                    'Explain in Malayalam',
                    'Quiz me on this paragraph',
                    'What are the key concepts of this chapter?',
                ],
            ];
        }

        // 4. "Quiz me"
        if (str_contains($lowerQ, 'quiz') || str_contains($lowerQ, 'question')) {
            $firstWord = $spans->first();
            $qText = $firstWord
                ? "Quick check! Without peeking, what does **\"{$firstWord->surface_word}\"** mean in this sentence?\n\n*Hint: Its Malayalam meaning is \"{$firstWord->translations['ml']}\".*"
                : "Quick check! Can you explain the main idea of \"{$chapter->title}\" in one simple sentence?";

            return [
                'reply' => $qText,
                'grade_adapted_for' => $gradeLevel,
                'grounded_source' => $paragraph ? "Paragraph {$paragraph->order_index} (Page {$paragraph->page_number})" : $chapter->title,
                'follow_up_prompts' => [
                    'Explain this paragraph in simple English',
                    'Give me another everyday example',
                    'What are the key concepts of this chapter?',
                ],
            ];
        }

        // 5. Default: Simple English grade-adapted explanation of current paragraph
        $simple = $paragraph?->simple_explanation ?: $chapter->summary;
        $concepts = collect($chapter->key_concepts ?? [])->take(2)->map(fn ($c) => "• {$c}")->implode("\n");

        return [
            'reply' => "Let's break this down simply for **{$gradeLevel}**:\n\n{$simple}".($concepts ? "\n\n**Remember:**\n{$concepts}" : ''),
            'grade_adapted_for' => $gradeLevel,
            'grounded_source' => $paragraph ? "Paragraph {$paragraph->order_index} (Page {$paragraph->page_number})" : $chapter->title,
            'follow_up_prompts' => [
                'Explain in Malayalam',
                'Give me another everyday example',
                'Quiz me on this paragraph',
            ],
        ];
    }

    private function tryGeminiTutor(string $gradeLevel, Chapter $chapter, ?Paragraph $paragraph, string $question, string $language): ?array
    {
        try {
            $apiKey = env('GEMINI_API_KEY');
            $model = env('GEMINI_MODEL', 'gemini-2.0-flash');
            $context = "Chapter: {$chapter->title}\nSummary: {$chapter->summary}\nParagraph: ".($paragraph?->body_text ?? '');
            $prompt = "You are a warm, child-safe Indian school tutor for a {$gradeLevel} student. Answer ONLY using this approved textbook lesson. Preferred language hint: {$language}. Keep it short (3-4 sentences), encouraging, and simple.\n\nLesson:\n{$context}\n\nStudent asks: {$question}";

            $res = Http::timeout(15)->post(
                "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}",
                ['contents' => [['parts' => [['text' => $prompt]]]]]
            );

            if (! $res->successful()) {
                return null;
            }

            $text = trim((string) $res->json('candidates.0.content.parts.0.text'));
            if ($text === '') {
                return null;
            }

            return [
                'reply' => $text,
                'grade_adapted_for' => $gradeLevel,
                'grounded_source' => $paragraph ? "Paragraph {$paragraph->order_index} (Page {$paragraph->page_number})" : $chapter->title,
                'follow_up_prompts' => [
                    'Give me another everyday example',
                    'Explain in Malayalam',
                    'Quiz me on this paragraph',
                ],
            ];
        } catch (\Throwable) {
            return null;
        }
    }
}
