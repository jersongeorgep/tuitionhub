<?php

namespace App\Services;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

class ChapterMediaGeneratorService
{
    /**
     * Generates a rich, chapter-specific illustrated SVG cover page stored in
     * public/generated-covers/ so every uploaded chapter PDF receives bespoke cover art.
     */
    public function generateCoverImage(string $chapterTitle, string $subject, string $gradeLevel, string $bodySample = ''): string
    {
        $theme = $this->detectTheme($chapterTitle.' '.$subject.' '.$bodySample);

        $dir = public_path('generated-covers');
        if (! File::exists($dir)) {
            File::makeDirectory($dir, 0755, true);
        }

        $filename = Str::slug(Str::limit($chapterTitle, 40, '')).'-'.Str::lower(Str::random(6)).'.svg';
        $safeTitle = htmlspecialchars(Str::limit($chapterTitle, 44), ENT_XML1 | ENT_QUOTES, 'UTF-8');
        $safeMeta = htmlspecialchars(strtoupper($subject.' • '.$gradeLevel), ENT_XML1 | ENT_QUOTES, 'UTF-8');

        $svg = $this->buildIllustratedCoverSvg($safeTitle, $safeMeta, $theme);
        File::put($dir.DIRECTORY_SEPARATOR.$filename, $svg);

        return '/generated-covers/'.$filename;
    }

    /**
     * Generates structured student revision notes (Summary, Key Takeaways,
     * Important Definitions & Formulas, Exam Tips, and Concept Map nodes).
     */
    public function generateRevisionNotes(string $chapterTitle, array $paragraphs, array $topWords): array
    {
        $keyPoints = [];
        foreach ($paragraphs as $idx => $p) {
            $keyPoints[] = [
                'point_number' => $idx + 1,
                'heading' => $p['heading'] ?? ('Part '.($idx + 1)),
                'note' => $p['simple_explanation'] ?? Str::limit($p['body_text'], 160),
                'page' => $p['page_number'] ?? ($idx + 1),
            ];
        }

        $definitions = array_map(fn ($w) => [
            'term' => $w['surface_word'],
            'ipa' => $w['ipa_phonetic'] ?? '',
            'definition' => $w['meaning_en'],
            'arabic' => $w['translations']['ar'] ?? '',
            'malayalam' => $w['translations']['ml'] ?? '',
        ], array_slice($topWords, 0, 6));

        $conceptMap = array_map(fn ($w, $idx) => [
            'node' => $w['surface_word'],
            'relation' => $idx === 0 ? 'Core Idea' : 'Connects to '.$chapterTitle,
            'detail' => Str::limit($w['meaning_en'], 72),
        ], array_slice($topWords, 0, 4), array_keys(array_slice($topWords, 0, 4)));

        return [
            'quick_summary' => 'Complete revision guide for "'.$chapterTitle.'" covering '.count($paragraphs).' textbook sections, '.count($definitions).' key terms, pronunciation cues, and exam-ready takeaways.',
            'key_points' => $keyPoints,
            'definitions_and_formulas' => $definitions,
            'concept_map' => $conceptMap,
            'exam_tips' => [
                'Read every highlighted keyword aloud in both Normal and Slow audio modes to master spelling and pronunciation.',
                'Review the contextual meanings (English + Arabic/Malayalam) before taking the 60-second Timed Revision Blitz.',
                'Use the AI Study Buddy to test yourself with extra real-world examples.',
            ],
        ];
    }

    /**
     * Builds a synchronized Audio Lesson playlist (Intro + Per-Paragraph Audio + Summary).
     */
    public function generateAudioLesson(string $chapterTitle, array $paragraphs, string $summary): array
    {
        $tracks = [
            [
                'id' => 'intro',
                'title' => 'Chapter Introduction',
                'speaker' => 'Tutor Narrator',
                'duration_sec' => 12,
                'script' => 'Welcome to School Tutoin Audio Lesson! Today we are learning '.$chapterTitle.'. Listen closely and tap any word you want to explore.',
            ],
        ];

        $totalSec = 12;
        foreach ($paragraphs as $idx => $p) {
            $wordCount = str_word_count($p['body_text']);
            $dur = max(10, (int) round($wordCount / 2.2));
            $totalSec += $dur;
            $tracks[] = [
                'id' => 'para-'.($idx + 1),
                'title' => ($p['heading'] ?: ('Paragraph '.($idx + 1))).' (Page '.($p['page_number'] ?? ($idx + 1)).')',
                'speaker' => 'Storyteller Voice',
                'duration_sec' => $dur,
                'script' => $p['body_text'],
                'simple_recap' => $p['simple_explanation'] ?? null,
            ];
        }

        $summaryDur = max(12, (int) round(str_word_count($summary) / 2.2));
        $totalSec += $summaryDur;
        $tracks[] = [
            'id' => 'recap',
            'title' => 'Quick Audio Revision Summary',
            'speaker' => 'Tutor Narrator',
            'duration_sec' => $summaryDur,
            'script' => 'Great job finishing this lesson! Here is your quick summary: '.$summary,
        ];

        return [
            'total_duration_sec' => $totalSec,
            'language' => 'en-GB / en-IN',
            'tracks' => $tracks,
        ];
    }

    /**
     * Generates a multi-scene Cartoon-Style Animated Video Storyboard ready for the
     * live interactive CartoonVideoPlayer (with character animations, backdrops, speech bubbles & voiceover).
     */
    public function generateCartoonVideo(string $chapterTitle, array $paragraphs, array $topWords, string $subject = 'English'): array
    {
        $theme = $this->detectTheme($chapterTitle.' '.$subject.' '.($paragraphs[0]['body_text'] ?? ''));

        $characterByTheme = match ($theme) {
            'science' => ['name' => 'Dr. Nova (Science Owl)', 'avatar' => 'scientist'],
            'garden' => ['name' => 'Pip the Sparrow', 'avatar' => 'sparrow'],
            'finance' => ['name' => 'Professor Owl', 'avatar' => 'owl'],
            'qatar' => ['name' => 'Captain Falcon', 'avatar' => 'falcon'],
            default => ['name' => 'Professor Owl', 'avatar' => 'owl'],
        };

        $scenes = [
            [
                'scene_number' => 1,
                'title' => 'Welcome to '.$chapterTitle.'!',
                'backdrop' => $theme,
                'character_name' => $characterByTheme['name'],
                'character_type' => $characterByTheme['avatar'],
                'dialogue_bubble' => 'Hi explorer! Ready to discover "'.$chapterTitle.'" together?',
                'narration' => 'Hello young scholar! Welcome to our animated cartoon lesson on '.$chapterTitle.'. Let us jump right into the story and discover exciting new words!',
                'key_word' => $topWords[0]['surface_word'] ?? null,
                'key_word_meaning' => isset($topWords[0])
                    ? ($topWords[0]['meaning_en'].' ('.($topWords[0]['translations']['ar'] ?? $topWords[0]['translations']['ml'] ?? '').')')
                    : null,
                'duration_sec' => 9,
            ],
        ];

        foreach (array_slice($paragraphs, 0, 4) as $idx => $p) {
            $highlight = $p['word_spans'][0] ?? ($topWords[$idx] ?? null);
            $scenes[] = [
                'scene_number' => $idx + 2,
                'title' => $p['heading'] ?: ('Scene '.($idx + 1)),
                'backdrop' => $idx % 2 === 0 ? $theme : ($theme === 'garden' ? 'river' : $theme),
                'character_name' => $characterByTheme['name'],
                'character_type' => $characterByTheme['avatar'],
                'dialogue_bubble' => $p['simple_explanation'] ?: Str::limit($p['body_text'], 110),
                'narration' => $p['body_text'].' '.($p['simple_explanation'] ?? ''),
                'key_word' => $highlight['surface_word'] ?? null,
                'key_word_meaning' => $highlight
                    ? ($highlight['meaning_en'].' • '.($highlight['translations']['ar'] ?? '').' • '.($highlight['translations']['ml'] ?? ''))
                    : null,
                'duration_sec' => 12,
            ];
        }

        $scenes[] = [
            'scene_number' => count($scenes) + 1,
            'title' => 'Superstar Chapter Recap!',
            'backdrop' => 'celebration',
            'character_name' => $characterByTheme['name'],
            'character_type' => $characterByTheme['avatar'],
            'dialogue_bubble' => 'Amazing work! Now try the 4-Mode Practice Games & Quiz to win your star badge!',
            'narration' => 'Fantastic job watching the cartoon lesson on '.$chapterTitle.'! Remember the new words you learned and jump into the quiz and word match games next!',
            'key_word' => 'Chapter Mastered!',
            'key_word_meaning' => count($topWords).' vocabulary words unlocked',
            'duration_sec' => 8,
        ];

        return $scenes;
    }

    private function detectTheme(string $text): string
    {
        $lower = Str::lower($text);
        if (str_contains($lower, 'photosynthesis') || str_contains($lower, 'chlorophyll') || str_contains($lower, 'science') || str_contains($lower, 'gravity')) {
            return 'science';
        }
        if (str_contains($lower, 'bird') || str_contains($lower, 'garden') || str_contains($lower, 'flower') || str_contains($lower, 'river')) {
            return 'garden';
        }
        if (str_contains($lower, 'bank') || str_contains($lower, 'riyal') || str_contains($lower, 'fraction') || str_contains($lower, 'math')) {
            return 'finance';
        }
        if (str_contains($lower, 'qatar') || str_contains($lower, 'doha') || str_contains($lower, 'lusail') || str_contains($lower, 'pearl') || str_contains($lower, 'heritage')) {
            return 'qatar';
        }

        return 'storybook';
    }

    private function buildIllustratedCoverSvg(string $title, string $meta, string $theme): string
    {
        $palettes = [
            'garden' => ['#065f46', '#10b981', '#fef3c7', '#fbbf24', '#34d399'],
            'science' => ['#1e1b4b', '#4f46e5', '#e0e7ff', '#38bdf8', '#22c55e'],
            'finance' => ['#312e81', '#7c3aed', '#fef3c7', '#f59e0b', '#34d399'],
            'qatar' => ['#4c0519', '#9f1239', '#fde68a', '#f59e0b', '#38bdf8'],
            'storybook' => ['#1e3a8a', '#3b82f6', '#fef3c7', '#fbbf24', '#10b981'],
        ];
        [$bg1, $bg2, $accentLight, $sunColor, $hillColor] = $palettes[$theme] ?? $palettes['storybook'];

        return <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <defs>
    <linearGradient id="sky" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{$bg1}"/>
      <stop offset="100%" stop-color="{$bg2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="80%" cy="22%" r="45%">
      <stop offset="0%" stop-color="{$sunColor}" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="{$sunColor}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#sky)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <circle cx="960" cy="145" r="78" fill="{$sunColor}" opacity="0.92"/>
  <circle cx="960" cy="145" r="115" fill="{$sunColor}" opacity="0.2"/>
  <!-- Soft floating clouds -->
  <g fill="#ffffff" opacity="0.16">
    <ellipse cx="220" cy="120" rx="110" ry="34"/>
    <ellipse cx="280" cy="105" rx="70" ry="28"/>
    <ellipse cx="720" cy="175" rx="95" ry="26"/>
  </g>
  <!-- Stylized rolling hills / waves -->
  <path d="M0 470 Q300 370 620 450 T1200 420 L1200 630 L0 630 Z" fill="{$hillColor}" opacity="0.45"/>
  <path d="M0 530 Q360 455 760 525 T1200 490 L1200 630 L0 630 Z" fill="#0f172a" opacity="0.42"/>
  <!-- Decorative sparkles -->
  <g fill="{$accentLight}" opacity="0.85">
    <circle cx="140" cy="240" r="5"/>
    <circle cx="520" cy="130" r="4"/>
    <circle cx="810" cy="260" r="6"/>
    <circle cx="1080" cy="310" r="5"/>
  </g>
  <!-- Cartoon Mascot Owl / Explorer Emblem -->
  <g transform="translate(880, 290)">
    <circle cx="95" cy="95" r="88" fill="#ffffff" opacity="0.16"/>
    <circle cx="95" cy="95" r="68" fill="#ffffff" opacity="0.95"/>
    <ellipse cx="95" cy="108" rx="42" ry="46" fill="{$bg2}"/>
    <circle cx="78" cy="88" r="14" fill="#ffffff"/>
    <circle cx="112" cy="88" r="14" fill="#ffffff"/>
    <circle cx="80" cy="88" r="6" fill="#0f172a"/>
    <circle cx="114" cy="88" r="6" fill="#0f172a"/>
    <polygon points="95,97 86,110 104,110" fill="{$sunColor}"/>
    <rect x="62" y="48" width="66" height="10" rx="5" fill="#0f172a"/>
    <polygon points="95,30 55,48 95,58 135,48" fill="#1e293b"/>
  </g>
  <!-- Metadata Pill & Chapter Title -->
  <rect x="72" y="150" width="420" height="40" rx="20" fill="#ffffff" opacity="0.18"/>
  <text x="96" y="176" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="800" fill="{$accentLight}" letter-spacing="1.5">{$meta}</text>
  <text x="72" y="275" font-family="Segoe UI, Arial, sans-serif" font-size="48" font-weight="800" fill="#ffffff">{$title}</text>
  <text x="72" y="335" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="{$accentLight}" opacity="0.92">AI Interactive Cover • Word Meanings • Revision Notes • Audio • Cartoon Video</text>
</svg>
SVG;
    }
}
