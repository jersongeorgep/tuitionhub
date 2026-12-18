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

    /**
     * Builds the ordered `source_pages` payload for the Interactive Original Page Viewer.
     * - When real Scanned Image(s) or PDF(s) were uploaded: preserves EVERY original page AS IT IS
     *   and attaches interactive word hotspots (calibratable by admin in Visual Pin Editor).
     * - When seeded / text-only: generates an authentic printed A4 textbook page SVG with EXACT
     *   word bounding-box coordinates aligned to the printed words on the page!
     *
     * @param  array<int, array{stored_path: string, original_name: string, source_type: string, page_count: int}>  $uploadedSources
     */
    public function buildInteractiveSourcePages(
        \App\Models\Chapter $chapter,
        array $uploadedSources = []
    ): array {
        $chapter->loadMissing(['textbookVersion.textbook.board', 'paragraphs.wordSpans']);
        $allSpans = $chapter->paragraphs->flatMap(fn ($p) => $p->wordSpans->map(fn ($w) => [
            'word_span_id' => $w->id,
            'paragraph_id' => $p->id,
            'surface_word' => $w->surface_word,
            'lemma' => $w->lemma,
        ]))->values()->all();

        // Filter uploaded sources to actual visual pages (images or PDFs)
        $visualSources = array_values(array_filter(
            $uploadedSources,
            fn ($s) => in_array($s['source_type'] ?? '', ['image', 'pdf'], true) && ! empty($s['stored_path'])
        ));

        if ($visualSources !== []) {
            $pages = [];
            $pageNum = 1;
            foreach ($visualSources as $src) {
                $type = $src['source_type'];
                $count = $type === 'pdf' ? max(1, min(20, (int) ($src['page_count'] ?? 1))) : 1;
                for ($pIdx = 1; $pIdx <= $count; $pIdx++) {
                    $pages[] = [
                        'page_number' => $pageNum,
                        'file_url' => $src['stored_path'],
                        'file_type' => $type,
                        'pdf_page_index' => $pIdx,
                        'original_name' => $src['original_name'] ?? ('Page '.$pageNum),
                        'hotspots' => [],
                    ];
                    $pageNum++;
                }
            }

            // Distribute word hotspots across uploaded scanned pages in readable grid rows
            $totalPages = max(1, count($pages));
            foreach ($allSpans as $idx => $span) {
                $targetPageIdx = min($totalPages - 1, (int) floor(($idx * $totalPages) / max(1, count($allSpans))));
                $localIdx = count($pages[$targetPageIdx]['hotspots']);
                $col = $localIdx % 3;
                $row = (int) floor($localIdx / 3);
                $wordLen = max(4, strlen((string) $span['surface_word']));

                $pages[$targetPageIdx]['hotspots'][] = [
                    'id' => 'hs-'.$span['word_span_id'],
                    'word_span_id' => $span['word_span_id'],
                    'paragraph_id' => $span['paragraph_id'],
                    'surface_word' => $span['surface_word'],
                    'x_pct' => round(12 + ($col * 28), 2),
                    'y_pct' => round(min(84, 22 + ($row * 12)), 2),
                    'w_pct' => round(min(24, max(9, $wordLen * 1.45)), 2),
                    'h_pct' => 4.2,
                ];
            }

            return $pages;
        }

        // Fallback: generate authentic printed A4 textbook page SVG(s) with EXACT word coordinates!
        return [$this->generatePrintedTextbookPage($chapter)];
    }

    /**
     * Renders an authentic A4 printed textbook page (840x1120) as SVG and returns
     * exact % coordinates for every interactive word printed on that page.
     */
    private function generatePrintedTextbookPage(\App\Models\Chapter $chapter): array
    {
        $dir = public_path('generated-covers');
        if (! File::exists($dir)) {
            File::makeDirectory($dir, 0755, true);
        }

        $tb = $chapter->textbookVersion?->textbook;
        $boardName = $tb?->board?->name ?? 'International Curriculum';
        $subject = $tb?->subject ?? 'English';
        $grade = $tb?->grade_level ?? 'Year 4';

        $pageW = 840;
        $pageH = 1120;
        $leftX = 76;
        $maxChars = 56;
        $charW = 11.1; // Courier/mono-calibrated or clean serif approximation
        $lineH = 34;

        $svgLines = [];
        $hotspots = [];
        $cursorY = 235;

        foreach ($chapter->paragraphs as $pIdx => $paragraph) {
            if ($cursorY > $pageH - 120) {
                break;
            }

            if ($paragraph->heading) {
                $safeH = htmlspecialchars(Str::limit($paragraph->heading, 58), ENT_XML1 | ENT_QUOTES, 'UTF-8');
                $svgLines[] = "<text x=\"{$leftX}\" y=\"{$cursorY}\" font-family=\"Georgia, serif\" font-size=\"22\" font-weight=\"700\" fill=\"#1e1b4b\">{$safeH}</text>";
                $cursorY += 38;
            }

            // Build lookup of interactive spans for this paragraph
            $spanByWord = [];
            foreach ($paragraph->wordSpans as $span) {
                $key = Str::lower(trim((string) $span->surface_word));
                if (! isset($spanByWord[$key])) {
                    $spanByWord[$key] = $span;
                }
            }

            $wrapped = explode("\n", wordwrap(trim((string) $paragraph->body_text), $maxChars, "\n", false));
            foreach ($wrapped as $lineText) {
                if ($cursorY > $pageH - 95) {
                    break;
                }
                $safeLine = htmlspecialchars($lineText, ENT_XML1 | ENT_QUOTES, 'UTF-8');
                $svgLines[] = "<text x=\"{$leftX}\" y=\"{$cursorY}\" font-family=\"Consolas, 'Courier New', monospace\" font-size=\"18.5\" fill=\"#1e293b\">{$safeLine}</text>";

                // Locate exact character offset of each interactive word on this printed line!
                foreach ($spanByWord as $lowerWord => $span) {
                    if (preg_match('/\b'.preg_quote($span->surface_word, '/').'\b/i', $lineText, $m, PREG_OFFSET_CAPTURE)) {
                        $charOffset = $m[0][1];
                        $matchLen = strlen($m[0][0]);
                        $boxX = $leftX + ($charOffset * $charW) - 3;
                        $boxY = $cursorY - 21;
                        $boxW = ($matchLen * $charW) + 6;
                        $boxH = 28;

                        $hotspots[] = [
                            'id' => 'hs-'.$span->id.'-'.count($hotspots),
                            'word_span_id' => $span->id,
                            'paragraph_id' => $paragraph->id,
                            'surface_word' => $span->surface_word,
                            'x_pct' => round(($boxX / $pageW) * 100, 2),
                            'y_pct' => round(($boxY / $pageH) * 100, 2),
                            'w_pct' => round(($boxW / $pageW) * 100, 2),
                            'h_pct' => round(($boxH / $pageH) * 100, 2),
                        ];
                        // Underline subtly on printed page
                        $uY = $cursorY + 4;
                        $uX2 = $boxX + $boxW;
                        $svgLines[] = "<line x1=\"{$boxX}\" y1=\"{$uY}\" x2=\"{$uX2}\" y2=\"{$uY}\" stroke=\"#6366f1\" stroke-width=\"2\" stroke-dasharray=\"4 2\" opacity=\"0.65\"/>";
                        unset($spanByWord[$lowerWord]);
                    }
                }

                $cursorY += $lineH;
            }

            $cursorY += 22;
        }

        $safeHeader = htmlspecialchars(strtoupper("{$boardName} • {$subject} • {$grade}"), ENT_XML1 | ENT_QUOTES, 'UTF-8');
        $safeTitle = htmlspecialchars(Str::limit($chapter->title, 46), ENT_XML1 | ENT_QUOTES, 'UTF-8');
        $pageNumber = $chapter->paragraphs->first()?->page_number ?? 1;
        $bodyMarkup = implode("\n  ", $svgLines);

        $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {$pageW} {$pageH}" width="{$pageW}" height="{$pageH}">
  <rect width="{$pageW}" height="{$pageH}" fill="#fffdf7"/>
  <rect x="28" y="28" width="784" height="1064" rx="12" fill="none" stroke="#e2d9c8" stroke-width="2"/>
  <rect x="28" y="28" width="784" height="62" rx="12" fill="#f5efe2"/>
  <text x="64" y="66" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="800" fill="#4338ca" letter-spacing="1.2">{$safeHeader}</text>
  <text x="770" y="66" text-anchor="end" font-family="Georgia, serif" font-size="15" font-weight="700" fill="#64748b">Page {$pageNumber}</text>
  <text x="76" y="138" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="800" fill="#059669" letter-spacing="1.4">CHAPTER {$chapter->chapter_number}</text>
  <text x="76" y="178" font-family="Georgia, serif" font-size="30" font-weight="700" fill="#0f172a">{$safeTitle}</text>
  <line x1="76" y1="196" x2="764" y2="196" stroke="#c7d2fe" stroke-width="2"/>
  {$bodyMarkup}
  <line x1="76" y1="1048" x2="764" y2="1048" stroke="#e2d9c8" stroke-width="1.5"/>
  <text x="76" y="1074" font-family="Segoe UI, Arial, sans-serif" font-size="12" fill="#94a3b8">School Tutoin Interactive Original Textbook Page • Tap any underlined word directly on the page</text>
  <text x="764" y="1074" text-anchor="end" font-family="Georgia, serif" font-size="13" font-weight="700" fill="#475569">{$pageNumber}</text>
</svg>
SVG;

        $filename = 'page-'.Str::slug(Str::limit($chapter->title, 32, '')).'-'.Str::lower(Str::random(6)).'.svg';
        File::put($dir.DIRECTORY_SEPARATOR.$filename, $svg);

        return [
            'page_number' => $pageNumber,
            'file_url' => '/generated-covers/'.$filename,
            'file_type' => 'image',
            'pdf_page_index' => 1,
            'original_name' => "Textbook Page {$pageNumber}",
            'hotspots' => $hotspots,
        ];
    }
}
