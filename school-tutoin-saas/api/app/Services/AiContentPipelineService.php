<?php

namespace App\Services;

use App\Models\AiGenerationJob;
use App\Models\AuditLog;
use App\Models\Chapter;
use App\Models\Paragraph;
use App\Models\Question;
use App\Models\WordSpan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class AiContentPipelineService
{
    public function __construct(private readonly ChapterMediaGeneratorService $media) {}

    /**
     * Curated educational lexicon for instant deterministic demo generation & fallback
     * when external LLM keys (GEMINI_API_KEY / OPENAI_API_KEY) are not configured.
     */
    private const BUILTIN_LEXICON = [
        'beautiful' => ['pos' => 'adjective', 'ipa' => '/ˈbjuːtɪfəl/', 'en' => 'Very pretty or pleasing to see.', 'ar' => 'جميل', 'ml' => 'മനോഹരമായ', 'hi' => 'सुंदर', 'ex' => 'The Doha garden has beautiful flowers.'],
        'garden' => ['pos' => 'noun', 'ipa' => '/ˈɡɑːrdən/', 'en' => 'A piece of land where flowers, palms, or vegetables are grown.', 'ar' => 'حديقة', 'ml' => 'പൂന്തോട്ടം', 'hi' => 'बगीचा', 'ex' => 'Families enjoy walking in the green garden at Aspire Park.'],
        'morning' => ['pos' => 'noun', 'ipa' => '/ˈmɔːrnɪŋ/', 'en' => 'The early part of the day from sunrise until noon.', 'ar' => 'صباح', 'ml' => 'രാവിലെ', 'hi' => 'सुबह', 'ex' => 'A cool breeze blows along the Corniche every morning.'],
        'sunlight' => ['pos' => 'noun', 'ipa' => '/ˈsʌnlaɪt/', 'en' => 'The bright warm light that comes from the sun.', 'ar' => 'ضوء الشمس', 'ml' => 'സൂര്യപ്രകാശം', 'hi' => 'धूप', 'ex' => 'Plants need sunlight to grow healthy and tall.'],
        'river' => ['pos' => 'noun', 'ipa' => '/ˈrɪvər/', 'en' => 'A large natural stream of fresh water flowing toward the sea.', 'ar' => 'نهر', 'ml' => 'നദി', 'hi' => 'नदी', 'ex' => 'Boats sail gently across the wide river.'],
        'water' => ['pos' => 'noun', 'ipa' => '/ˈwɔːtər/', 'en' => 'A clear liquid essential for all living plants, animals, and people.', 'ar' => 'ماء', 'ml' => 'വെള്ളം', 'hi' => 'पानी', 'ex' => 'Conserving clean water is vital in desert climates.'],
        'energy' => ['pos' => 'noun', 'ipa' => '/ˈenərdʒi/', 'en' => 'The power or ability to do work, move, or grow.', 'ar' => 'طاقة', 'ml' => 'ഊർജ്ജം', 'hi' => 'ऊर्जा', 'ex' => 'Solar panels in Qatar turn sunlight into clean energy.'],
        'photosynthesis' => ['pos' => 'noun', 'ipa' => '/ˌfoʊtoʊˈsɪnθəsɪs/', 'en' => 'The process by which green plants use sunlight, water, and carbon dioxide to make food.', 'ar' => 'البناء الضوئي', 'ml' => 'പ്രകാശസംശ്ലേഷണം', 'hi' => 'प्रकाश संश्लेषण', 'ex' => 'Leaves carry out photosynthesis during the daytime.'],
        'chlorophyll' => ['pos' => 'noun', 'ipa' => '/ˈklɔːrəfɪl/', 'en' => 'The green pigment inside plant leaves that absorbs sunlight.', 'ar' => 'الكلوروفيل', 'ml' => 'ഹരിതകം', 'hi' => 'पर्णहरित', 'ex' => 'Chlorophyll gives leaves their bright green colour.'],
        'fraction' => ['pos' => 'noun', 'ipa' => '/ˈfrækʃən/', 'en' => 'A numerical part of a whole object or group divided into equal pieces.', 'ar' => 'كسر رياضي', 'ml' => 'ഭിന്നസംഖ്യ', 'hi' => 'भिन्न', 'ex' => 'One slice out of four equal flatbread pieces is the fraction 1/4.'],
        'equal' => ['pos' => 'adjective', 'ipa' => '/ˈiːkwəl/', 'en' => 'Having the exact same size, value, or amount.', 'ar' => 'متساوي', 'ml' => 'തുല്യമായ', 'hi' => 'बराबर', 'ex' => 'We divided 20 Qatari Riyals into two equal shares of 10 QAR.'],
        'curious' => ['pos' => 'adjective', 'ipa' => '/ˈkjʊriəs/', 'en' => 'Eager to learn, explore, or know more about something.', 'ar' => 'فضولي / محب للمعرفة', 'ml' => 'ജിജ്ഞാസയുള്ള', 'hi' => 'जिज्ञासु', 'ex' => 'The curious student asked thoughtful questions in science lab.'],
        'discover' => ['pos' => 'verb', 'ipa' => '/dɪˈskʌvər/', 'en' => 'To find or learn something new for the first time.', 'ar' => 'يكتشف', 'ml' => 'കണ്ടെത്തുക', 'hi' => 'खोजना', 'ex' => 'Scientists discover new facts through experiments.'],
        'protect' => ['pos' => 'verb', 'ipa' => '/prəˈtekt/', 'en' => 'To keep someone or something safe from harm or damage.', 'ar' => 'يحمي', 'ml' => 'സംരക്ഷിക്കുക', 'hi' => 'रक्षा करना', 'ex' => 'Mangroves protect Qatar coastlines and marine life.'],
        'nature' => ['pos' => 'noun', 'ipa' => '/ˈneɪtʃər/', 'en' => 'The physical world including plants, animals, deserts, and seas.', 'ar' => 'الطبيعة', 'ml' => 'പ്രകൃതി', 'hi' => 'प्रकृति', 'ex' => 'We must respect and care for nature.'],
        'heritage' => ['pos' => 'noun', 'ipa' => '/ˈherɪtɪdʒ/', 'en' => 'Valued traditions, history, and culture passed down through generations.', 'ar' => 'تراث', 'ml' => 'പൈതൃകം', 'hi' => 'विरासत', 'ex' => 'Souq Waqif celebrates Qatar\'s rich cultural heritage.'],
        'gravity' => ['pos' => 'noun', 'ipa' => '/ˈɡrævɪti/', 'en' => 'The invisible force that pulls objects toward the centre of the Earth.', 'ar' => 'الجاذبية', 'ml' => 'ഗുരുത്വാകർഷണം', 'hi' => 'गुरुत्वाकर्षण', 'ex' => 'Gravity pulls a dropped ball back to the ground.'],
        'habitat' => ['pos' => 'noun', 'ipa' => '/ˈhæbɪtæt/', 'en' => 'The natural home or environment where an animal or plant lives.', 'ar' => 'موطن طبيعي', 'ml' => 'ആവാസവ്യവസ്ഥ', 'hi' => 'प्राकृतिक आवास', 'ex' => 'Al Thakira mangroves are a vital habitat for flamingos.'],
        'oxygen' => ['pos' => 'noun', 'ipa' => '/ˈɒksɪdʒən/', 'en' => 'A vital gas in the air that humans and animals breathe to stay alive.', 'ar' => 'الأكسجين', 'ml' => 'ഓക്സിജൻ', 'hi' => 'ऑक्सीजन', 'ex' => 'Green trees release fresh oxygen into the air.'],
    ];

    /**
     * Execute the full staged AI content pipeline for a job.
     * Chapters are ALWAYS placed in `in_review` so a human teacher must verify before publishing.
     */
    public function runJob(AiGenerationJob $job): Chapter
    {
        $job->update([
            'status' => 'extracting',
            'progress_pct' => 20,
            'started_at' => now(),
            'error_message' => null,
        ]);

        try {
            $rawParagraphs = $this->extractParagraphs($job->raw_source_text);

            $job->update([
                'status' => 'generating',
                'progress_pct' => 55,
            ]);

            $structured = $this->generateStructuredContent($job, $rawParagraphs);

            $job->update([
                'status' => 'validating',
                'progress_pct' => 85,
            ]);

            $chapter = DB::transaction(function () use ($job, $structured) {
                $nextNumber = (int) Chapter::where('textbook_version_id', $job->textbook_version_id)->max('chapter_number') + 1;

                $chapter = Chapter::create([
                    'textbook_version_id' => $job->textbook_version_id,
                    'chapter_number' => $nextNumber,
                    'title' => $job->chapter_title,
                    'slug' => Str::slug($job->chapter_title).'-'.Str::lower(Str::random(5)),
                    'summary' => $structured['summary'],
                    'learning_objectives' => $structured['learning_objectives'],
                    'key_concepts' => $structured['key_concepts'],
                    'revision_notes' => $structured['revision_notes'],
                    'slide_outline' => $structured['slide_outline'],
                    'worksheet_items' => $structured['worksheet_items'],
                    'flashcards' => $structured['flashcards'],
                    'audio_lesson' => $structured['audio_lesson'],
                    'cartoon_video_scenes' => $structured['cartoon_video_scenes'],
                    'estimated_minutes' => max(10, count($structured['paragraphs']) * 5),
                    'is_free_preview' => false,
                    'review_status' => 'in_review', // Human-in-the-loop governance gate
                    'source_reference' => $job->source_filename ?: 'Uploaded Chapter PDF',
                    'source_pdf_path' => $job->source_pdf_path,
                    'cover_image_url' => $structured['cover_image_url'],
                    'ai_model_used' => $job->provider.':'.$job->model_name,
                    'version_hash' => hash('sha256', $job->chapter_title.'|'.$job->raw_source_text.'|'.now()->timestamp),
                ]);

                $wordSpanCount = 0;
                foreach ($structured['paragraphs'] as $index => $pData) {
                    $paragraph = Paragraph::create([
                        'chapter_id' => $chapter->id,
                        'order_index' => $index + 1,
                        'page_number' => $pData['page_number'] ?? ($index + 1),
                        'heading' => $pData['heading'] ?? null,
                        'body_text' => $pData['body_text'],
                        'simple_explanation' => $pData['simple_explanation'] ?? null,
                        'illustration_caption' => $pData['illustration_caption'] ?? null,
                    ]);

                    foreach ($pData['word_spans'] as $span) {
                        WordSpan::create([
                            'paragraph_id' => $paragraph->id,
                            'start_offset' => $span['start_offset'],
                            'end_offset' => $span['end_offset'],
                            'surface_word' => $span['surface_word'],
                            'lemma' => $span['lemma'],
                            'part_of_speech' => $span['part_of_speech'],
                            'ipa_phonetic' => $span['ipa_phonetic'],
                            'meaning_en' => $span['meaning_en'],
                            'translations' => $span['translations'],
                            'simple_example' => $span['simple_example'],
                            'difficulty_level' => $span['difficulty_level'],
                        ]);
                        $wordSpanCount++;
                    }
                }

                foreach ($structured['questions'] as $qIndex => $qData) {
                    Question::create([
                        'chapter_id' => $chapter->id,
                        'question_type' => $qData['question_type'],
                        'difficulty' => $qData['difficulty'] ?? 'easy',
                        'prompt' => $qData['prompt'],
                        'options' => $qData['options'] ?? null,
                        'correct_answer' => $qData['correct_answer'],
                        'explanation' => $qData['explanation'] ?? null,
                        'source_page' => $qData['source_page'] ?? 1,
                        'order_index' => $qIndex + 1,
                    ]);
                }

                $job->update([
                    'chapter_id' => $chapter->id,
                    'status' => 'ready_for_review',
                    'progress_pct' => 100,
                    'finished_at' => now(),
                    'output_summary' => [
                        'paragraphs_created' => count($structured['paragraphs']),
                        'word_spans_created' => $wordSpanCount,
                        'questions_created' => count($structured['questions']),
                        'flashcards_created' => count($structured['flashcards']),
                        'cartoon_scenes_created' => count($structured['cartoon_video_scenes']),
                        'audio_tracks_created' => count($structured['audio_lesson']['tracks'] ?? []),
                        'cover_image_url' => $structured['cover_image_url'],
                        'review_status' => 'in_review',
                    ],
                ]);

                AuditLog::record(
                    'ai_pipeline.chapter_generated',
                    $job->submitted_by_user_id,
                    $job->school_id,
                    Chapter::class,
                    $chapter->id,
                    ['job_id' => $job->id, 'provider' => $job->provider, 'word_spans' => $wordSpanCount]
                );

                return $chapter;
            });

            return $chapter->load(['paragraphs.wordSpans', 'questions']);
        } catch (\Throwable $e) {
            $job->update([
                'status' => 'failed',
                'error_message' => $e->getMessage(),
                'finished_at' => now(),
            ]);

            throw $e;
        }
    }

    private function extractParagraphs(string $rawText): array
    {
        $normalized = str_replace(["\r\n", "\r"], "\n", trim($rawText));
        $blocks = preg_split("/\n{2,}/", $normalized) ?: [];

        $cleaned = [];
        foreach ($blocks as $block) {
            $text = trim(preg_replace('/\s+/', ' ', $block) ?? '');
            if ($text !== '') {
                $cleaned[] = $text;
            }
        }

        if (empty($cleaned)) {
            $cleaned[] = $normalized;
        }

        return $cleaned;
    }

    private function generateStructuredContent(AiGenerationJob $job, array $rawParagraphs): array
    {
        // Optional live Gemini API integration when GEMINI_API_KEY is configured and provider === 'gemini'
        if ($job->provider === 'gemini' && env('GEMINI_API_KEY')) {
            $live = $this->tryGeminiGeneration($job, $rawParagraphs);
            if ($live !== null) {
                return $live;
            }
        }

        // Deterministic context-aware educational generator (zero API cost, instant local testing)
        $paragraphs = [];
        $allKeywords = [];

        foreach ($rawParagraphs as $idx => $bodyText) {
            $spans = $this->extractContextualWordSpans($bodyText);
            foreach ($spans as $sp) {
                $allKeywords[$sp['lemma']] = $sp;
            }

            $paragraphs[] = [
                'page_number' => $idx + 1,
                'heading' => $idx === 0 ? 'Introduction' : 'Section '.($idx + 1),
                'body_text' => $bodyText,
                'simple_explanation' => 'Key takeaway from paragraph '.($idx + 1).': '.Str::limit($bodyText, 140),
                'illustration_caption' => 'Visual diagram illustrating '.Str::lower($job->chapter_title).' (Page '.($idx + 1).')',
                'word_spans' => $spans,
            ];
        }

        $topWords = array_values(array_slice($allKeywords, 0, 6));
        $questions = $this->buildQuestions($job->chapter_title, $rawParagraphs, $topWords);
        $flashcards = array_map(fn ($w) => [
            'front' => $w['surface_word'].' ('.$w['ipa_phonetic'].')',
            'back' => $w['meaning_en'].' — Malayalam: '.($w['translations']['ml'] ?? ''),
        ], $topWords);

        $worksheetItems = [
            ['type' => 'vocabulary_match', 'instruction' => 'Match each chapter word with its simple meaning.', 'words' => array_column($topWords, 'surface_word')],
            ['type' => 'short_response', 'instruction' => 'Write 2 sentences in your own words explaining the main idea of "'.$job->chapter_title.'".'],
            ['type' => 'reading_aloud', 'instruction' => 'Practice reading Paragraph 1 aloud using the slow and normal audio playback buttons.'],
        ];

        $summary = 'AI-structured learning guide for "'.$job->chapter_title.'". Contains '.count($paragraphs).' interactive paragraphs with contextual word meanings, translations, study notes, audio lesson, cartoon video, practice questions, and revision flashcards ready for teacher review.';
        $textbook = $job->textbookVersion?->textbook;
        $subject = $textbook?->subject ?? 'General Studies';
        $gradeLevel = $textbook?->grade_level ?? 'Year 4';

        $coverUrl = $this->media->generateCoverImage($job->chapter_title, $subject, $gradeLevel, $job->raw_source_text);
        $revisionNotes = $this->media->generateRevisionNotes($job->chapter_title, $paragraphs, $topWords);
        $audioLesson = $this->media->generateAudioLesson($job->chapter_title, $paragraphs, $summary);
        $cartoonVideo = $this->media->generateCartoonVideo($job->chapter_title, $paragraphs, $topWords, $subject);

        return [
            'summary' => $summary,
            'cover_image_url' => $coverUrl,
            'revision_notes' => $revisionNotes,
            'audio_lesson' => $audioLesson,
            'cartoon_video_scenes' => $cartoonVideo,
            'learning_objectives' => [
                'Read and understand every paragraph of '.$job->chapter_title,
                'Master key vocabulary words with pronunciation and Arabic/Malayalam/Hindi meanings',
                'Watch the animated cartoon explainer, listen to audio lessons, and complete quizzes',
            ],
            'key_concepts' => array_map(fn ($w) => $w['surface_word'].': '.$w['meaning_en'], array_slice($topWords, 0, 4)),
            'slide_outline' => [
                ['slide' => 1, 'title' => $job->chapter_title, 'bullets' => ['Chapter overview', 'Why this topic matters']],
                ['slide' => 2, 'title' => 'Core Vocabulary', 'bullets' => array_map(fn ($w) => $w['surface_word'].' — '.$w['meaning_en'], array_slice($topWords, 0, 3))],
                ['slide' => 3, 'title' => 'Quick Revision & Quiz', 'bullets' => ['Key takeaways', 'Class practice check']],
            ],
            'worksheet_items' => $worksheetItems,
            'flashcards' => $flashcards,
            'paragraphs' => $paragraphs,
            'questions' => $questions,
        ];
    }

    /**
     * Anchors word meanings to exact character offsets (start_offset, end_offset)
     * and applies contextual disambiguation (e.g., river bank vs. money bank).
     */
    private function extractContextualWordSpans(string $bodyText): array
    {
        $spans = [];
        $seenInParagraph = [];
        $lowerBody = Str::lower($bodyText);
        $stopWords = ['the', 'and', 'that', 'this', 'with', 'from', 'into', 'over', 'they', 'them', 'were', 'have', 'been', 'will', 'when', 'what', 'where', 'which', 'their', 'there', 'about', 'would', 'could', 'should', 'through', 'because', 'while'];

        if (preg_match_all('/\b[A-Za-z]{4,}\b/', $bodyText, $matches, PREG_OFFSET_CAPTURE)) {
            foreach ($matches[0] as [$word, $offset]) {
                $lemma = Str::lower($word);
                if (in_array($lemma, $stopWords, true) || isset($seenInParagraph[$lemma])) {
                    continue;
                }

                // Contextual disambiguation example: "bank"
                if ($lemma === 'bank') {
                    $isRiverContext = str_contains($lowerBody, 'river') || str_contains($lowerBody, 'water') || str_contains($lowerBody, 'stream');
                    $spans[] = [
                        'start_offset' => $offset,
                        'end_offset' => $offset + strlen($word),
                        'surface_word' => $word,
                        'lemma' => 'bank',
                        'part_of_speech' => 'noun',
                        'ipa_phonetic' => '/bæŋk/',
                        'meaning_en' => $isRiverContext
                            ? 'The raised land along the side of a river or stream.'
                            : 'A safe institution where people deposit, save, and borrow money.',
                        'translations' => $isRiverContext
                            ? ['ar' => 'ضفة النهر', 'ml' => 'നദീതീരം', 'hi' => 'नदी का किनारा']
                            : ['ar' => 'بنك (مؤسسة مالية)', 'ml' => 'ബാങ്ക് (ധനകാര്യ സ്ഥാപനം)', 'hi' => 'बैंक (वित्तीय संस्थान)'],
                        'simple_example' => $isRiverContext
                            ? 'We sat under a shade tree on the grassy river bank.'
                            : 'My mother visited the bank to open a savings account.',
                        'difficulty_level' => 'medium',
                    ];
                    $seenInParagraph[$lemma] = true;
                    continue;
                }

                if (isset(self::BUILTIN_LEXICON[$lemma])) {
                    $entry = self::BUILTIN_LEXICON[$lemma];
                    $spans[] = [
                        'start_offset' => $offset,
                        'end_offset' => $offset + strlen($word),
                        'surface_word' => $word,
                        'lemma' => $lemma,
                        'part_of_speech' => $entry['pos'],
                        'ipa_phonetic' => $entry['ipa'],
                        'meaning_en' => $entry['en'],
                        'translations' => ['ar' => $entry['ar'], 'ml' => $entry['ml'], 'hi' => $entry['hi']],
                        'simple_example' => $entry['ex'],
                        'difficulty_level' => strlen($word) >= 9 ? 'hard' : 'easy',
                    ];
                    $seenInParagraph[$lemma] = true;
                } elseif (strlen($word) >= 6 && count($spans) < 7) {
                    $spans[] = [
                        'start_offset' => $offset,
                        'end_offset' => $offset + strlen($word),
                        'surface_word' => $word,
                        'lemma' => $lemma,
                        'part_of_speech' => 'vocabulary',
                        'ipa_phonetic' => '/'.Str::lower($word).'/',
                        'meaning_en' => 'Important chapter term used in context: "'.Str::limit($bodyText, 85).'". (Pending teacher refinement)',
                        'translations' => ['ml' => 'അധ്യായ പദം (അധ്യാപക പരിശോധനയ്ക്ക്)', 'hi' => 'अध्याय शब्द (शिक्षक समीक्षा के लिए)'],
                        'simple_example' => 'We learned the word "'.$word.'" in today\'s lesson.',
                        'difficulty_level' => 'medium',
                    ];
                    $seenInParagraph[$lemma] = true;
                }
            }
        }

        return $spans;
    }

    private function buildQuestions(string $chapterTitle, array $rawParagraphs, array $topWords): array
    {
        $questions = [];

        if (! empty($topWords)) {
            $first = $topWords[0];
            $questions[] = [
                'question_type' => 'mcq',
                'difficulty' => 'easy',
                'prompt' => 'What is the contextual meaning of the word "'.$first['surface_word'].'" in this chapter?',
                'options' => [
                    $first['meaning_en'],
                    'A type of heavy winter storm in the mountains.',
                    'A tool used only by astronomers at night.',
                    'None of the above.',
                ],
                'correct_answer' => $first['meaning_en'],
                'explanation' => 'In "'.$chapterTitle.'", "'.$first['surface_word'].'" means: '.$first['meaning_en'],
                'source_page' => 1,
            ];
        }

        if (count($topWords) >= 2) {
            $second = $topWords[1];
            $questions[] = [
                'question_type' => 'fill_blank',
                'difficulty' => 'medium',
                'prompt' => 'Fill in the blank: The word that means "'.Str::lower($second['meaning_en']).'" is ________.',
                'options' => null,
                'correct_answer' => $second['surface_word'],
                'explanation' => 'Example usage: '.$second['simple_example'],
                'source_page' => 1,
            ];
        }

        $questions[] = [
            'question_type' => 'true_false',
            'difficulty' => 'easy',
            'prompt' => 'True or False: Reading each paragraph carefully and checking unfamiliar word meanings improves comprehension of "'.$chapterTitle.'".',
            'options' => ['True', 'False'],
            'correct_answer' => 'True',
            'explanation' => 'Contextual meanings and audio pronunciation help students retain chapter concepts.',
            'source_page' => 1,
        ];

        return $questions;
    }

    private function tryGeminiGeneration(AiGenerationJob $job, array $rawParagraphs): ?array
    {
        try {
            $apiKey = env('GEMINI_API_KEY');
            $model = env('GEMINI_MODEL', 'gemini-2.0-flash');
            $prompt = "You are an educational curriculum assistant for Indian K-12 students. Return strict JSON with keys: summary, learning_objectives (array of 3 strings), key_concepts (array of 3 strings). Chapter title: {$job->chapter_title}. Text:\n".implode("\n\n", $rawParagraphs);

            $response = Http::timeout(20)->post(
                "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}",
                [
                    'contents' => [['parts' => [['text' => $prompt]]]],
                    'generationConfig' => ['responseMimeType' => 'application/json'],
                ]
            );

            if (! $response->successful()) {
                return null;
            }

            $text = $response->json('candidates.0.content.parts.0.text');
            $parsed = json_decode((string) $text, true);
            if (! is_array($parsed) || empty($parsed['summary'])) {
                return null;
            }

            // Merge LLM summary/objectives with strictly verified offset word spans
            $fallback = $this->generateStructuredContent(
                tap(clone $job, fn ($j) => $j->provider = 'demo'),
                $rawParagraphs
            );
            $fallback['summary'] = $parsed['summary'];
            if (! empty($parsed['learning_objectives']) && is_array($parsed['learning_objectives'])) {
                $fallback['learning_objectives'] = $parsed['learning_objectives'];
            }
            if (! empty($parsed['key_concepts']) && is_array($parsed['key_concepts'])) {
                $fallback['key_concepts'] = $parsed['key_concepts'];
            }

            return $fallback;
        } catch (\Throwable) {
            return null;
        }
    }
}
