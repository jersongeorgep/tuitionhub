<?php

namespace Database\Seeders;

use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Board;
use App\Models\Chapter;
use App\Models\Classroom;
use App\Models\ClassroomEnrollment;
use App\Models\ContentReview;
use App\Models\DiaryEntry;
use App\Models\FeeInvoice;
use App\Models\Notice;
use App\Models\Paragraph;
use App\Models\ParentStudentLink;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Publisher;
use App\Models\Question;
use App\Models\School;
use App\Models\SchoolLicense;
use App\Models\SchoolMembership;
use App\Models\SchoolSeatAllocation;
use App\Models\StudentChapterProgress;
use App\Models\Subscription;
use App\Models\Textbook;
use App\Models\TextbookVersion;
use App\Models\User;
use App\Models\VocabularyNotebook;
use App\Models\WordSpan;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Subscription & School Licensing Plans
        $plans = [
            ['code' => 'free', 'name' => 'Free Explorer', 'audience' => 'individual', 'billing_cycle' => 'monthly', 'price_inr' => 0, 'per_student_annual_inr' => null, 'includes_erp' => false, 'features' => ['Sample interactive chapters', 'Tap-to-understand words & Malayalam meanings', 'Limited practice quizzes']],
            ['code' => 'student_basic', 'name' => 'Student Basic', 'audience' => 'individual', 'billing_cycle' => 'monthly', 'price_inr' => 99, 'per_student_annual_inr' => null, 'includes_erp' => false, 'features' => ['Full chapters for selected class', 'Word meanings & audio pronunciation', 'Personal vocabulary notebook']],
            ['code' => 'student_plus', 'name' => 'Student Plus', 'audience' => 'individual', 'billing_cycle' => 'monthly', 'price_inr' => 199, 'per_student_annual_inr' => null, 'includes_erp' => false, 'features' => ['All boards & classes', 'Unlimited worksheets & quizzes', 'Offline chapter download & progress tracking']],
            ['code' => 'student_annual', 'name' => 'Student Annual', 'audience' => 'individual', 'billing_cycle' => 'annual', 'price_inr' => 1499, 'per_student_annual_inr' => null, 'includes_erp' => false, 'features' => ['12 months full Student Plus access', 'Save 37% vs monthly', 'Parent weekly progress insights']],
            ['code' => 'school_starter', 'name' => 'School Starter', 'audience' => 'school', 'billing_cycle' => 'annual', 'price_inr' => 15000, 'per_student_annual_inr' => 50, 'includes_erp' => false, 'features' => ['Interactive chapters for enrolled students', 'Unified home + school student login', 'Seat quota management']],
            ['code' => 'school_learning_plus', 'name' => 'School Learning Plus', 'audience' => 'school', 'billing_cycle' => 'annual', 'price_inr' => 35000, 'per_student_annual_inr' => 220, 'includes_erp' => true, 'features' => ['Full interactive curriculum', 'Teacher worksheet & homework diary', 'Daily attendance & parent notices']],
            ['code' => 'school_erp_complete', 'name' => 'School ERP Complete', 'audience' => 'school', 'billing_cycle' => 'annual', 'price_inr' => 65000, 'per_student_annual_inr' => 450, 'includes_erp' => true, 'features' => ['Full Learning + Complete School ERP', 'Fee schedules, receipts & report cards', 'Dedicated onboarding & priority support']],
        ];

        $planModels = [];
        foreach ($plans as $planData) {
            $planModels[$planData['code']] = Plan::updateOrCreate(['code' => $planData['code']], $planData);
        }

        // 2. Demo Schools (Multi-Tenant Isolation)
        $stMarys = School::updateOrCreate(['slug' => 'st-marys-public-kochi'], [
            'name' => "St. Mary's Public School, Kochi",
            'code' => 'SMPS-KOC-01',
            'board_default' => 'Kerala State Board',
            'email' => 'office@stmarys.edu.in',
            'phone' => '+91 484 2345678',
            'address' => 'MG Road, Ernakulam',
            'city' => 'Kochi',
            'state' => 'Kerala',
            'academic_year' => '2026-2027',
            'is_verified' => true,
            'status' => 'active',
        ]);

        $greenValley = School::updateOrCreate(['slug' => 'green-valley-bengaluru'], [
            'name' => 'Green Valley Academy, Bengaluru',
            'code' => 'GVA-BLR-02',
            'board_default' => 'CBSE',
            'email' => 'office@greenvalley.edu.in',
            'phone' => '+91 80 44556677',
            'address' => 'Indiranagar 100ft Road',
            'city' => 'Bengaluru',
            'state' => 'Karnataka',
            'academic_year' => '2026-2027',
            'is_verified' => true,
            'status' => 'pilot',
        ]);

        // 3. Users across all 5 SaaS roles
        $password = Hash::make('Password123!');

        $platformAdmin = User::updateOrCreate(['email' => 'admin@schooltutoin.app'], [
            'name' => 'Jerson Thomas (Platform Admin)',
            'password' => $password,
            'role' => 'platform_admin',
            'preferred_language' => 'ml',
            'avatar_color' => 'indigo',
        ]);

        $schoolAdmin = User::updateOrCreate(['email' => 'principal@stmarys.edu.in'], [
            'name' => 'Sr. Clara Joseph (Principal)',
            'password' => $password,
            'role' => 'school_admin',
            'phone' => '+91 98470 11223',
            'preferred_language' => 'ml',
            'avatar_color' => 'emerald',
        ]);

        $teacher = User::updateOrCreate(['email' => 'anita.teacher@stmarys.edu.in'], [
            'name' => 'Anita Menon (Teacher)',
            'password' => $password,
            'role' => 'teacher',
            'phone' => '+91 98470 22334',
            'preferred_language' => 'ml',
            'avatar_color' => 'amber',
        ]);

        $parent = User::updateOrCreate(['email' => 'meera.parent@example.com'], [
            'name' => 'Meera Nair (Parent)',
            'password' => $password,
            'role' => 'parent',
            'phone' => '+91 98950 55443',
            'preferred_language' => 'ml',
            'avatar_color' => 'rose',
        ]);

        $aarav = User::updateOrCreate(['email' => 'aarav.student@example.com'], [
            'name' => 'Aarav Nair',
            'password' => $password,
            'role' => 'student',
            'preferred_language' => 'ml',
            'grade_level' => 'Class 4',
            'avatar_color' => 'sky',
        ]);

        $diya = User::updateOrCreate(['email' => 'diya.student@example.com'], [
            'name' => 'Diya Nair',
            'password' => $password,
            'role' => 'student',
            'preferred_language' => 'ml',
            'grade_level' => 'Class 8',
            'avatar_color' => 'violet',
        ]);

        $rohan = User::updateOrCreate(['email' => 'rohan.free@example.com'], [
            'name' => 'Rohan Varma (Free Tier)',
            'password' => $password,
            'role' => 'student',
            'preferred_language' => 'ml',
            'grade_level' => 'Class 4',
            'avatar_color' => 'slate',
        ]);

        $school2Admin = User::updateOrCreate(['email' => 'principal@greenvalley.edu.in'], [
            'name' => 'Rajesh Rao (Green Valley Principal)',
            'password' => $password,
            'role' => 'school_admin',
            'preferred_language' => 'hi',
            'avatar_color' => 'teal',
        ]);

        // Memberships & Parent-Child Links
        foreach ([
            [$stMarys->id, $schoolAdmin->id, 'school_admin', 'ADM-001'],
            [$stMarys->id, $teacher->id, 'teacher', 'TCH-104'],
            [$stMarys->id, $aarav->id, 'student', 'STD-401'],
            [$stMarys->id, $parent->id, 'parent', 'PAR-401'],
            [$greenValley->id, $school2Admin->id, 'school_admin', 'GVA-001'],
        ] as [$schoolId, $userId, $role, $code]) {
            SchoolMembership::updateOrCreate(
                ['school_id' => $schoolId, 'user_id' => $userId, 'role' => $role],
                ['member_code' => $code, 'is_active' => true, 'joined_at' => now()]
            );
        }

        ParentStudentLink::updateOrCreate(['parent_user_id' => $parent->id, 'student_user_id' => $aarav->id], ['relationship' => 'mother', 'is_primary' => true]);
        ParentStudentLink::updateOrCreate(['parent_user_id' => $parent->id, 'student_user_id' => $diya->id], ['relationship' => 'mother', 'is_primary' => true]);

        // 4. School License (gives Aarav unified home + school entitlement) & Individual Subscription (for Diya)
        $stMarysLicense = SchoolLicense::updateOrCreate(
            ['school_id' => $stMarys->id, 'plan_id' => $planModels['school_learning_plus']->id],
            [
                'seat_quota' => 250,
                'seats_used' => 1,
                'includes_erp' => true,
                'status' => 'active',
                'starts_at' => now()->subDays(30),
                'ends_at' => now()->addMonths(11),
                'contract_amount_inr' => 35000,
            ]
        );

        SchoolSeatAllocation::updateOrCreate(
            ['school_license_id' => $stMarysLicense->id, 'student_user_id' => $aarav->id],
            ['school_id' => $stMarys->id, 'status' => 'active', 'assigned_at' => now()->subDays(25)]
        );

        $diyaSub = Subscription::updateOrCreate(
            ['student_user_id' => $diya->id, 'plan_id' => $planModels['student_plus']->id],
            [
                'payer_user_id' => $parent->id,
                'status' => 'active',
                'starts_at' => now()->subDays(12),
                'ends_at' => now()->addDays(18),
                'auto_renew' => true,
                'provider' => 'razorpay',
                'provider_subscription_id' => 'sub_demo_diya_001',
            ]
        );

        Payment::updateOrCreate(['receipt_no' => 'RCPT-2026-1001'], [
            'user_id' => $parent->id,
            'subscription_id' => $diyaSub->id,
            'amount_inr' => 199,
            'currency' => 'INR',
            'status' => 'paid',
            'razorpay_order_id' => 'order_demo_1001',
            'razorpay_payment_id' => 'pay_demo_1001',
            'paid_at' => now()->subDays(12),
        ]);

        // 5. Boards, Publishers & Textbooks
        $keralaBoard = Board::updateOrCreate(['code' => 'KERALA_SCERT'], [
            'name' => 'Kerala State Board',
            'region' => 'Kerala, India',
            'description' => 'SCERT Kerala curriculum with English & Malayalam interactive vocabulary support.',
        ]);

        $cbseBoard = Board::updateOrCreate(['code' => 'CBSE_NCERT'], [
            'name' => 'CBSE',
            'region' => 'All India',
            'description' => 'Central Board of Secondary Education curriculum for Classes 1 to 12.',
        ]);

        $openPub = Publisher::updateOrCreate(['code' => 'TUTOIN_OPEN'], [
            'name' => 'School Tutoin Open Curriculum',
            'license_type' => 'open_licensed',
        ]);

        // Textbook 1: Class 4 English (Kerala State Board)
        $eng4Book = Textbook::updateOrCreate(['title' => 'Kerala English Reader — Class 4'], [
            'board_id' => $keralaBoard->id,
            'publisher_id' => $openPub->id,
            'syllabus_name' => 'SCERT Primary English',
            'grade_level' => 'Class 4',
            'grade_band' => 'primary',
            'subject' => 'English',
            'language' => 'English',
            'cover_theme' => 'emerald',
            'is_free_sample' => true,
        ]);

        $eng4Ver = TextbookVersion::updateOrCreate(['textbook_id' => $eng4Book->id, 'version_number' => '1.0.0'], [
            'academic_year' => '2026-2027',
            'status' => 'published',
            'version_hash' => hash('sha256', 'eng4-v1'),
            'published_at' => now()->subDays(20),
        ]);

        // Chapter 1 (Free Preview, Published): Exact "beautiful garden" & river "bank" example!
        $ch1 = Chapter::updateOrCreate(
            ['textbook_version_id' => $eng4Ver->id, 'chapter_number' => 1],
            [
                'title' => 'The Little Bird and the Garden',
                'slug' => 'the-little-bird-and-the-garden',
                'summary' => 'A gentle story about a curious little sparrow exploring a blooming garden and resting beside a sparkling river bank, teaching descriptive vocabulary and nature appreciation.',
                'learning_objectives' => [
                    'Read short descriptive paragraphs aloud with clear pronunciation',
                    'Understand contextual meanings of adjectives and nature words in English and Malayalam',
                    'Answer comprehension questions and save new words to your vocabulary notebook',
                ],
                'key_concepts' => [
                    'Adjectives describe people, places, and things (e.g., beautiful garden, gentle breeze)',
                    'Context clues tell us the exact meaning of words like "bank" (river bank vs. money bank)',
                ],
                'slide_outline' => [
                    ['slide' => 1, 'title' => 'Meet the Little Bird', 'bullets' => ['Setting: Early morning sunlight', 'Main character: A curious sparrow']],
                    ['slide' => 2, 'title' => 'Words to Explore', 'bullets' => ['beautiful (മനോഹരമായ)', 'garden (പൂന്തോട്ടം)', 'river bank (നദീതീരം)']],
                    ['slide' => 3, 'title' => 'Story Moral', 'bullets' => ['Observing nature brings joy', 'Sharing kindness with every living creature']],
                ],
                'worksheet_items' => [
                    ['type' => 'word_match', 'instruction' => 'Match "beautiful", "gentle", and "curious" with their Malayalam meanings.'],
                    ['type' => 'sentence_builder', 'instruction' => 'Write a sentence of your own using the word "beautiful".'],
                    ['type' => 'pronunciation_drill', 'instruction' => 'Tap each highlighted word and repeat it slowly twice.'],
                ],
                'flashcards' => [
                    ['front' => 'beautiful (/ˈbjuːtɪfəl/)', 'back' => 'Very pretty or pleasing to see — മനോഹരമായ'],
                    ['front' => 'garden (/ˈɡɑːrdən/)', 'back' => 'A piece of land where flowers and plants grow — പൂന്തോട്ടം'],
                    ['front' => 'bank (/bæŋk/) [River Context]', 'back' => 'The land along the edge of a river — നദീതീരം'],
                    ['front' => 'curious (/ˈkjʊriəs/)', 'back' => 'Eager to learn or know more — ജിജ്ഞാസയുള്ള'],
                ],
                'estimated_minutes' => 15,
                'is_free_preview' => true,
                'review_status' => 'published',
                'reviewed_by_user_id' => $teacher->id,
                'reviewed_at' => now()->subDays(18),
                'review_notes' => 'Verified Malayalam translations, IPA pronunciation, and age-appropriate examples for Class 4.',
                'source_reference' => 'Unit 1, Pages 8–10',
                'ai_model_used' => 'school-tutoin-structured-v1',
                'version_hash' => hash('sha256', 'eng4-ch1-v1'),
            ]
        );

        $ch1Paragraphs = [
            [
                'order_index' => 1,
                'page_number' => 8,
                'heading' => 'A Bright Morning',
                'body_text' => 'The little bird flew over the beautiful garden. Golden sunlight warmed the blooming jasmine and red hibiscus flowers below.',
                'simple_explanation' => 'Early in the morning, a small bird flies above a lovely garden filled with bright jasmine and hibiscus flowers.',
                'illustration_caption' => 'A sparrow gliding over colourful flowers bathed in morning sunlight.',
                'spans' => [
                    ['word' => 'beautiful', 'pos' => 'adjective', 'ipa' => '/ˈbjuːtɪfəl/', 'en' => 'Very pretty or pleasing to see.', 'ml' => 'മനോഹരമായ', 'hi' => 'सुंदर', 'ex' => 'The garden has beautiful flowers.', 'diff' => 'easy'],
                    ['word' => 'garden', 'pos' => 'noun', 'ipa' => '/ˈɡɑːrdən/', 'en' => 'A piece of land where flowers, trees, or vegetables are grown.', 'ml' => 'പൂന്തോട്ടം', 'hi' => 'बगीचा', 'ex' => 'Grandfather waters the plants in our garden every evening.', 'diff' => 'easy'],
                    ['word' => 'sunlight', 'pos' => 'noun', 'ipa' => '/ˈsʌnlaɪt/', 'en' => 'The bright warm light that comes from the sun.', 'ml' => 'സൂര്യപ്രകാശം', 'hi' => 'धूप', 'ex' => 'Soft morning sunlight entered the classroom window.', 'diff' => 'easy'],
                    ['word' => 'blooming', 'pos' => 'adjective', 'ipa' => '/ˈbluːmɪŋ/', 'en' => 'Opening up into fresh, healthy flowers.', 'ml' => 'വിരിയുന്ന', 'hi' => 'खिलते हुए', 'ex' => 'Bees buzzed around the blooming marigold plants.', 'diff' => 'medium'],
                ],
            ],
            [
                'order_index' => 2,
                'page_number' => 9,
                'heading' => 'Beside the Sparkling River',
                'body_text' => 'Feeling curious, the sparrow glided down to rest on the grassy river bank. A gentle breeze carried sweet music across the clear water.',
                'simple_explanation' => 'Wanting to explore more, the bird lands on the green edge beside the river while a soft wind blows over the clean water.',
                'illustration_caption' => 'The sparrow resting on the green river bank as ripples move across the water.',
                'spans' => [
                    ['word' => 'curious', 'pos' => 'adjective', 'ipa' => '/ˈkjʊriəs/', 'en' => 'Eager to learn, see, or know more about something.', 'ml' => 'ജിജ്ഞാസയുള്ള', 'hi' => 'जिज्ञासु', 'ex' => 'The curious child watched the butterfly closely.', 'diff' => 'medium'],
                    ['word' => 'glided', 'pos' => 'verb', 'ipa' => '/ˈɡlaɪdɪd/', 'en' => 'Moved smoothly and quietly through the air without flapping hard.', 'ml' => 'തെന്നിനീങ്ങി', 'hi' => 'फिसलते हुए उड़ा', 'ex' => 'The paper plane glided across the playground.', 'diff' => 'medium'],
                    ['word' => 'bank', 'pos' => 'noun', 'ipa' => '/bæŋk/', 'en' => 'The raised land along the side of a river or stream.', 'ml' => 'നദീതീരം', 'hi' => 'नदी का किनारा', 'ex' => 'Fishermen tied their small wooden boat to the river bank.', 'diff' => 'medium'],
                    ['word' => 'gentle', 'pos' => 'adjective', 'ipa' => '/ˈdʒentəl/', 'en' => 'Soft, mild, and kind rather than rough or strong.', 'ml' => 'മൃദുവായ', 'hi' => 'कोमल', 'ex' => 'A gentle breeze cooled us after the race.', 'diff' => 'easy'],
                    ['word' => 'breeze', 'pos' => 'noun', 'ipa' => '/briːz/', 'en' => 'A light, pleasant wind.', 'ml' => 'ഇളംകാറ്റ്', 'hi' => 'मंद हवा', 'ex' => 'We enjoyed the cool sea breeze on the beach.', 'diff' => 'easy'],
                ],
            ],
            [
                'order_index' => 3,
                'page_number' => 10,
                'heading' => 'A Song of Gratitude',
                'body_text' => 'Before flying home, the sparrow sang a cheerful melody to thank nature for the shelter, fresh berries, and peaceful morning.',
                'simple_explanation' => 'Before returning to its nest, the happy bird sings a sweet song to show thankfulness for the trees, food, and calm morning.',
                'illustration_caption' => 'The sparrow singing joyfully on a mango branch.',
                'spans' => [
                    ['word' => 'cheerful', 'pos' => 'adjective', 'ipa' => '/ˈtʃɪrfəl/', 'en' => 'Noticeably happy, bright, and full of joy.', 'ml' => 'സന്തോഷമുള്ള', 'hi' => 'प्रसन्न', 'ex' => 'Her cheerful smile made everyone feel welcome.', 'diff' => 'easy'],
                    ['word' => 'melody', 'pos' => 'noun', 'ipa' => '/ˈmelədi/', 'en' => 'A sequence of musical notes that sounds sweet and pleasant.', 'ml' => 'ഈണം', 'hi' => 'धुन', 'ex' => 'He hummed a lovely melody on the way to school.', 'diff' => 'medium'],
                    ['word' => 'shelter', 'pos' => 'noun', 'ipa' => '/ˈʃeltər/', 'en' => 'A safe place that protects from rain, sun, or danger.', 'ml' => 'അഭയം', 'hi' => 'आश्रय', 'ex' => 'The big banyan tree gave shelter to travellers from the rain.', 'diff' => 'medium'],
                    ['word' => 'peaceful', 'pos' => 'adjective', 'ipa' => '/ˈpiːsfəl/', 'en' => 'Quiet, calm, and free from disturbance.', 'ml' => 'ശാന്തമായ', 'hi' => 'शांतिपूर्ण', 'ex' => 'The library is a peaceful place to read books.', 'diff' => 'easy'],
                ],
            ],
        ];

        $firstWordSpan = null;
        foreach ($ch1Paragraphs as $pData) {
            $paragraph = Paragraph::updateOrCreate(
                ['chapter_id' => $ch1->id, 'order_index' => $pData['order_index']],
                [
                    'page_number' => $pData['page_number'],
                    'heading' => $pData['heading'],
                    'body_text' => $pData['body_text'],
                    'simple_explanation' => $pData['simple_explanation'],
                    'illustration_caption' => $pData['illustration_caption'],
                ]
            );

            $paragraph->wordSpans()->delete();
            foreach ($pData['spans'] as $sp) {
                $offset = stripos($pData['body_text'], $sp['word']);
                if ($offset === false) {
                    continue;
                }
                $ws = WordSpan::create([
                    'paragraph_id' => $paragraph->id,
                    'start_offset' => $offset,
                    'end_offset' => $offset + strlen($sp['word']),
                    'surface_word' => substr($pData['body_text'], $offset, strlen($sp['word'])),
                    'lemma' => strtolower($sp['word']),
                    'part_of_speech' => $sp['pos'],
                    'ipa_phonetic' => $sp['ipa'],
                    'meaning_en' => $sp['en'],
                    'translations' => ['ml' => $sp['ml'], 'hi' => $sp['hi']],
                    'simple_example' => $sp['ex'],
                    'difficulty_level' => $sp['diff'],
                ]);
                $firstWordSpan ??= $ws;
            }
        }

        $ch1->questions()->delete();
        foreach ([
            [
                'question_type' => 'mcq',
                'difficulty' => 'easy',
                'prompt' => 'What does the word "beautiful" mean in the sentence "The little bird flew over the beautiful garden"?',
                'options' => ['Very pretty or pleasing to see', 'Very noisy and crowded', 'Dark and rainy', 'Extremely tall'],
                'correct_answer' => 'Very pretty or pleasing to see',
                'explanation' => '"Beautiful" (മനോഹരമായ) describes something very pretty or pleasing to see.',
                'source_page' => 8,
                'order_index' => 1,
            ],
            [
                'question_type' => 'mcq',
                'difficulty' => 'medium',
                'prompt' => 'In this story, what does the word "bank" refer to?',
                'options' => ['The raised land along the side of a river', 'A place where people deposit money', 'A wooden bench in school', 'A bundle of flowers'],
                'correct_answer' => 'The raised land along the side of a river',
                'explanation' => 'Because the sentence says "grassy river bank", context tells us it means നദീതീരം (river edge).',
                'source_page' => 9,
                'order_index' => 2,
            ],
            [
                'question_type' => 'fill_blank',
                'difficulty' => 'easy',
                'prompt' => 'A light, pleasant wind is called a ________.',
                'options' => null,
                'correct_answer' => 'breeze',
                'explanation' => 'Paragraph 2 mentions "A gentle breeze carried sweet music across the clear water."',
                'source_page' => 9,
                'order_index' => 3,
            ],
            [
                'question_type' => 'true_false',
                'difficulty' => 'easy',
                'prompt' => 'The sparrow sang a cheerful melody to thank nature before flying home.',
                'options' => ['True', 'False'],
                'correct_answer' => 'True',
                'explanation' => 'Paragraph 3 describes the sparrow singing a cheerful melody in gratitude.',
                'source_page' => 10,
                'order_index' => 4,
            ],
        ] as $q) {
            Question::create(array_merge($q, ['chapter_id' => $ch1->id]));
        }

        // Chapter 2 (Paid, Published): Demonstrates context disambiguation of "bank" (financial)
        $ch2 = Chapter::updateOrCreate(
            ['textbook_version_id' => $eng4Ver->id, 'chapter_number' => 2],
            [
                'title' => 'A Visit to the Town Bank',
                'slug' => 'a-visit-to-the-town-bank',
                'summary' => 'Meera visits the town bank with her father to learn how savings accounts work, highlighting how the same English word ("bank") changes meaning in a financial context.',
                'learning_objectives' => [
                    'Understand practical everyday vocabulary about saving money',
                    'Compare multiple meanings of the word "bank" based on sentence context',
                ],
                'key_concepts' => ['Saving regularly builds good financial habits', 'Context determines exact word meaning'],
                'slide_outline' => [
                    ['slide' => 1, 'title' => 'Inside the Town Bank', 'bullets' => ['Savings passbook', 'Friendly cashier']],
                ],
                'worksheet_items' => [
                    ['type' => 'compare', 'instruction' => 'Write two sentences showing both meanings of the word "bank".'],
                ],
                'flashcards' => [
                    ['front' => 'bank (/bæŋk/) [Financial Context]', 'back' => 'A safe institution where people keep and save money — ബാങ്ക്'],
                    ['front' => 'savings (/ˈseɪvɪŋz/)', 'back' => 'Money kept aside for future needs — സമ്പാദ്യം'],
                ],
                'estimated_minutes' => 12,
                'is_free_preview' => false,
                'review_status' => 'published',
                'reviewed_by_user_id' => $teacher->id,
                'reviewed_at' => now()->subDays(15),
                'source_reference' => 'Unit 2, Page 18',
                'ai_model_used' => 'school-tutoin-structured-v1',
                'version_hash' => hash('sha256', 'eng4-ch2-v1'),
            ]
        );

        $ch2Para = Paragraph::updateOrCreate(
            ['chapter_id' => $ch2->id, 'order_index' => 1],
            [
                'page_number' => 18,
                'heading' => 'Opening a Savings Account',
                'body_text' => 'On Saturday morning, Maya walked into the town bank with her father to deposit her coin savings safely.',
                'simple_explanation' => 'Maya goes with her father to a financial bank so she can keep the coins she saved in a safe account.',
                'illustration_caption' => 'A friendly clerk handing Maya her new savings passbook.',
            ]
        );
        $ch2Para->wordSpans()->delete();
        foreach ([
            ['word' => 'bank', 'pos' => 'noun', 'ipa' => '/bæŋk/', 'en' => 'A safe financial institution where people keep, save, and borrow money.', 'ml' => 'ബാങ്ക് (ധനകാര്യ സ്ഥാപനം)', 'hi' => 'बैंक (वित्तीय संस्थान)', 'ex' => 'We visited the bank to deposit money.', 'diff' => 'easy'],
            ['word' => 'deposit', 'pos' => 'verb', 'ipa' => '/dɪˈpɒzɪt/', 'en' => 'To place money into a bank account for safekeeping.', 'ml' => 'നിക്ഷേപിക്കുക', 'hi' => 'जमा करना', 'ex' => 'She decided to deposit her birthday gift money.', 'diff' => 'medium'],
            ['word' => 'savings', 'pos' => 'noun', 'ipa' => '/ˈseɪvɪŋz/', 'en' => 'Money that you keep aside instead of spending right away.', 'ml' => 'സമ്പാദ്യം', 'hi' => 'बचत', 'ex' => 'Regular savings help families plan for the future.', 'diff' => 'easy'],
        ] as $sp) {
            $offset = stripos($ch2Para->body_text, $sp['word']);
            WordSpan::create([
                'paragraph_id' => $ch2Para->id,
                'start_offset' => $offset,
                'end_offset' => $offset + strlen($sp['word']),
                'surface_word' => substr($ch2Para->body_text, $offset, strlen($sp['word'])),
                'lemma' => strtolower($sp['word']),
                'part_of_speech' => $sp['pos'],
                'ipa_phonetic' => $sp['ipa'],
                'meaning_en' => $sp['en'],
                'translations' => ['ml' => $sp['ml'], 'hi' => $sp['hi']],
                'simple_example' => $sp['ex'],
                'difficulty_level' => $sp['diff'],
            ]);
        }

        $ch2->questions()->delete();
        Question::create([
            'chapter_id' => $ch2->id,
            'question_type' => 'mcq',
            'difficulty' => 'easy',
            'prompt' => 'Why did Maya visit the town bank with her father?',
            'options' => ['To deposit her coin savings safely', 'To go fishing by the river', 'To buy hibiscus flowers', 'To borrow a storybook'],
            'correct_answer' => 'To deposit her coin savings safely',
            'explanation' => 'Here, "bank" is a financial institution where people deposit their savings.',
            'source_page' => 18,
            'order_index' => 1,
        ]);

        // Textbook 2: Class 8 Science (CBSE) — Middle/Senior style
        $sci8Book = Textbook::updateOrCreate(['title' => 'CBSE Science Explorer — Class 8'], [
            'board_id' => $cbseBoard->id,
            'publisher_id' => $openPub->id,
            'syllabus_name' => 'NCERT Science',
            'grade_level' => 'Class 8',
            'grade_band' => 'middle',
            'subject' => 'Science',
            'language' => 'English',
            'cover_theme' => 'indigo',
            'is_free_sample' => false,
        ]);

        $sci8Ver = TextbookVersion::updateOrCreate(['textbook_id' => $sci8Book->id, 'version_number' => '1.0.0'], [
            'academic_year' => '2026-2027',
            'status' => 'published',
            'version_hash' => hash('sha256', 'sci8-v1'),
            'published_at' => now()->subDays(14),
        ]);

        $sciCh1 = Chapter::updateOrCreate(
            ['textbook_version_id' => $sci8Ver->id, 'chapter_number' => 1],
            [
                'title' => 'Photosynthesis & Plant Nutrition',
                'slug' => 'photosynthesis-and-plant-nutrition',
                'summary' => 'Understand how autotrophic green plants convert light energy into chemical food (glucose) and release oxygen into Earth\'s atmosphere.',
                'learning_objectives' => [
                    'Explain the chemical equation of photosynthesis: 6CO2 + 6H2O + Sunlight -> C6H12O6 + 6O2',
                    'Identify the roles of chlorophyll, stomata, and xylem vessels',
                ],
                'key_concepts' => [
                    'Formula: Carbon Dioxide + Water --(Sunlight / Chlorophyll)--> Glucose + Oxygen',
                    'Stomata regulate gas exchange on the underside of leaves',
                ],
                'slide_outline' => [
                    ['slide' => 1, 'title' => 'How Plants Make Food', 'bullets' => ['Raw materials: CO2, Water, Sunlight', 'Site: Chloroplasts in leaves']],
                    ['slide' => 2, 'title' => 'Exam Key Formula', 'bullets' => ['6CO2 + 6H2O -> C6H12O6 + 6O2', 'Oxygen is released through stomata']],
                ],
                'worksheet_items' => [
                    ['type' => 'diagram_label', 'instruction' => 'Draw a leaf cross-section and label chlorophyll and stomata.'],
                    ['type' => 'formula_practice', 'instruction' => 'Write the balanced chemical equation for photosynthesis.'],
                ],
                'flashcards' => [
                    ['front' => 'Photosynthesis', 'back' => 'Process by which green plants make food using sunlight — പ്രകാശസംശ്ലേഷണം'],
                    ['front' => 'Chlorophyll', 'back' => 'Green pigment that traps solar energy — ഹരിതകം'],
                    ['front' => 'Stomata', 'back' => 'Tiny pores on leaves for gas exchange — ആസ്യരന്ധ്രങ്ങൾ'],
                ],
                'estimated_minutes' => 20,
                'is_free_preview' => false,
                'review_status' => 'published',
                'reviewed_by_user_id' => $platformAdmin->id,
                'reviewed_at' => now()->subDays(12),
                'source_reference' => 'Chapter 1, Pages 1–4',
                'ai_model_used' => 'school-tutoin-structured-v1',
                'version_hash' => hash('sha256', 'sci8-ch1-v1'),
            ]
        );

        $sciPara = Paragraph::updateOrCreate(
            ['chapter_id' => $sciCh1->id, 'order_index' => 1],
            [
                'page_number' => 1,
                'heading' => 'Solar Energy Into Food',
                'body_text' => 'During photosynthesis, green leaves use chlorophyll to capture sunlight and convert water and carbon dioxide into glucose while releasing oxygen through tiny stomata.',
                'simple_explanation' => 'Leaves act like solar kitchens: green chlorophyll traps sunlight to combine water and carbon dioxide into plant food (glucose) and fresh oxygen.',
                'illustration_caption' => 'Sunlight entering a green leaf while CO2 enters and O2 exits through stomata.',
            ]
        );
        $sciPara->wordSpans()->delete();
        foreach ([
            ['word' => 'photosynthesis', 'pos' => 'noun', 'ipa' => '/ˌfoʊtoʊˈsɪnθəsɪs/', 'en' => 'The biological process by which green plants make food from sunlight, water, and carbon dioxide.', 'ml' => 'പ്രകാശസംശ്ലേഷണം', 'hi' => 'प्रकाश संश्लेषण', 'ex' => 'Photosynthesis sustains almost all life on Earth.', 'diff' => 'hard'],
            ['word' => 'chlorophyll', 'pos' => 'noun', 'ipa' => '/ˈklɔːrəfɪl/', 'en' => 'The green pigment inside plant cells that absorbs light energy.', 'ml' => 'ഹരിതകം', 'hi' => 'पर्णहरित', 'ex' => 'Without chlorophyll, leaves cannot trap sunlight efficiently.', 'diff' => 'hard'],
            ['word' => 'glucose', 'pos' => 'noun', 'ipa' => '/ˈɡluːkoʊs/', 'en' => 'A simple sugar produced by plants as an energy-rich food source.', 'ml' => 'ഗ്ലൂക്കോസ്', 'hi' => 'ग्लूकोज़', 'ex' => 'Plants store extra glucose in the form of starch.', 'diff' => 'medium'],
            ['word' => 'oxygen', 'pos' => 'noun', 'ipa' => '/ˈɒksɪdʒən/', 'en' => 'A life-supporting gas released by plants and breathed in by animals and humans.', 'ml' => 'ഓക്സിജൻ', 'hi' => 'ऑक्सीजन', 'ex' => 'Forests produce a large share of Earth\'s oxygen.', 'diff' => 'easy'],
            ['word' => 'stomata', 'pos' => 'noun', 'ipa' => '/ˈstoʊmətə/', 'en' => 'Microscopic pores on plant leaves that allow carbon dioxide in and oxygen out.', 'ml' => 'ആസ്യരന്ധ്രങ്ങൾ', 'hi' => 'रंध्र (स्टोमाटा)', 'ex' => 'Guard cells open and close stomata to prevent water loss.', 'diff' => 'hard'],
        ] as $sp) {
            $offset = stripos($sciPara->body_text, $sp['word']);
            WordSpan::create([
                'paragraph_id' => $sciPara->id,
                'start_offset' => $offset,
                'end_offset' => $offset + strlen($sp['word']),
                'surface_word' => substr($sciPara->body_text, $offset, strlen($sp['word'])),
                'lemma' => strtolower($sp['word']),
                'part_of_speech' => $sp['pos'],
                'ipa_phonetic' => $sp['ipa'],
                'meaning_en' => $sp['en'],
                'translations' => ['ml' => $sp['ml'], 'hi' => $sp['hi']],
                'simple_example' => $sp['ex'],
                'difficulty_level' => $sp['diff'],
            ]);
        }

        $sciCh1->questions()->delete();
        Question::create([
            'chapter_id' => $sciCh1->id,
            'question_type' => 'mcq',
            'difficulty' => 'medium',
            'prompt' => 'Which green pigment absorbs sunlight during photosynthesis?',
            'options' => ['Chlorophyll', 'Haemoglobin', 'Starch', 'Nitrogen'],
            'correct_answer' => 'Chlorophyll',
            'explanation' => 'Chlorophyll inside chloroplasts captures light energy required to synthesize glucose.',
            'source_page' => 1,
            'order_index' => 1,
        ]);

        // Textbook 3: Pending Teacher Review Chapter (Demonstrates Human-in-the-Loop Gate)
        $math4Book = Textbook::updateOrCreate(['title' => 'Kerala Mathematics — Class 4'], [
            'board_id' => $keralaBoard->id,
            'publisher_id' => $openPub->id,
            'syllabus_name' => 'SCERT Primary Maths',
            'grade_level' => 'Class 4',
            'grade_band' => 'primary',
            'subject' => 'Mathematics',
            'language' => 'English',
            'cover_theme' => 'amber',
            'is_free_sample' => false,
        ]);

        $math4Ver = TextbookVersion::updateOrCreate(['textbook_id' => $math4Book->id, 'version_number' => '1.0.0'], [
            'academic_year' => '2026-2027',
            'status' => 'in_review',
            'version_hash' => hash('sha256', 'math4-v1'),
        ]);

        $mathDraft = Chapter::updateOrCreate(
            ['textbook_version_id' => $math4Ver->id, 'chapter_number' => 1],
            [
                'title' => 'Fractions in Everyday Life',
                'slug' => 'fractions-in-everyday-life',
                'summary' => 'AI-drafted chapter introducing halves, quarters, and equal parts using real-life kitchen examples. Awaiting teacher verification before student launch.',
                'learning_objectives' => ['Identify equal parts of a whole', 'Write simple fractions such as 1/2 and 1/4'],
                'key_concepts' => ['Numerator counts selected parts; denominator counts total equal parts'],
                'estimated_minutes' => 15,
                'is_free_preview' => false,
                'review_status' => 'in_review',
                'source_reference' => 'Maths Unit 3 Draft PDF',
                'ai_model_used' => 'school-tutoin-structured-v1',
                'version_hash' => hash('sha256', 'math4-ch1-draft'),
            ]
        );

        $mathPara = Paragraph::updateOrCreate(
            ['chapter_id' => $mathDraft->id, 'order_index' => 1],
            [
                'page_number' => 24,
                'heading' => 'Sharing Equally',
                'body_text' => 'When you cut a round dosa into four equal pieces, each piece is a fraction called one-quarter.',
                'simple_explanation' => 'Dividing one whole item into 4 equal slices creates four quarters (1/4 each).',
            ]
        );
        $mathPara->wordSpans()->delete();
        $fracOffset = stripos($mathPara->body_text, 'fraction');
        WordSpan::create([
            'paragraph_id' => $mathPara->id,
            'start_offset' => $fracOffset,
            'end_offset' => $fracOffset + strlen('fraction'),
            'surface_word' => 'fraction',
            'lemma' => 'fraction',
            'part_of_speech' => 'noun',
            'ipa_phonetic' => '/ˈfrækʃən/',
            'meaning_en' => 'A part of a whole object divided into equal pieces.',
            'translations' => ['ml' => 'ഭിന്നസംഖ്യ', 'hi' => 'भिन्न'],
            'simple_example' => 'Half an apple is written as the fraction 1/2.',
            'difficulty_level' => 'easy',
        ]);

        // Seed Student Progress & Saved Word for Aarav
        if ($firstWordSpan) {
            VocabularyNotebook::updateOrCreate(
                ['student_user_id' => $aarav->id, 'word_span_id' => $firstWordSpan->id],
                ['chapter_id' => $ch1->id, 'mastery_status' => 'familiar', 'notes' => 'Used to describe flowers in Chapter 1', 'saved_at' => now()->subDays(2)]
            );
        }

        StudentChapterProgress::updateOrCreate(
            ['student_user_id' => $aarav->id, 'chapter_id' => $ch1->id],
            [
                'paragraphs_read_count' => 3,
                'words_tapped_count' => 9,
                'quiz_attempts_count' => 1,
                'best_quiz_score_pct' => 75,
                'weak_topics' => ['Contextual meaning of bank'],
                'completed_at' => now()->subDay(),
                'last_accessed_at' => now()->subHours(4),
            ]
        );

        // 6. School ERP Seed Data for St. Mary's Public School
        $class4A = Classroom::updateOrCreate(
            ['school_id' => $stMarys->id, 'name' => 'Class 4 - A'],
            ['grade_level' => 'Class 4', 'section' => 'A', 'academic_year' => '2026-2027', 'class_teacher_user_id' => $teacher->id]
        );

        Classroom::updateOrCreate(
            ['school_id' => $stMarys->id, 'name' => 'Class 8 - B'],
            ['grade_level' => 'Class 8', 'section' => 'B', 'academic_year' => '2026-2027', 'class_teacher_user_id' => $teacher->id]
        );

        ClassroomEnrollment::updateOrCreate(
            ['classroom_id' => $class4A->id, 'student_user_id' => $aarav->id],
            ['school_id' => $stMarys->id, 'roll_number' => '04A-01', 'status' => 'active']
        );

        Attendance::updateOrCreate(
            ['school_id' => $stMarys->id, 'classroom_id' => $class4A->id, 'student_user_id' => $aarav->id, 'attendance_date' => now()->toDateString()],
            ['status' => 'present', 'remarks' => 'Active participation in reading', 'marked_by_user_id' => $teacher->id]
        );

        Attendance::updateOrCreate(
            ['school_id' => $stMarys->id, 'classroom_id' => $class4A->id, 'student_user_id' => $aarav->id, 'attendance_date' => now()->subDay()->toDateString()],
            ['status' => 'present', 'remarks' => null, 'marked_by_user_id' => $teacher->id]
        );

        DiaryEntry::updateOrCreate(
            ['school_id' => $stMarys->id, 'classroom_id' => $class4A->id, 'title' => 'Read Chapter 1 & Practice 5 New Words'],
            [
                'teacher_user_id' => $teacher->id,
                'subject' => 'English',
                'entry_type' => 'homework',
                'description' => 'Open "The Little Bird and the Garden" in School Tutoin, listen to the pronunciation of beautiful, curious, and breeze, and complete the 4-question chapter quiz.',
                'chapter_id' => $ch1->id,
                'due_date' => now()->addDays(2)->toDateString(),
            ]
        );

        Notice::updateOrCreate(
            ['school_id' => $stMarys->id, 'title' => 'Parent-Teacher Digital Learning Orientation'],
            [
                'classroom_id' => null,
                'author_user_id' => $schoolAdmin->id,
                'body' => 'Dear Parents, all St. Mary\'s students now have unified home and school access to School Tutoin interactive textbooks under our school license—no extra individual payment is needed.',
                'priority' => 'important',
                'published_at' => now()->subDays(1),
            ]
        );

        FeeInvoice::updateOrCreate(
            ['school_id' => $stMarys->id, 'student_user_id' => $aarav->id, 'title' => 'Term 2 Tuition & Digital Learning Fee'],
            [
                'amount_inr' => 4500,
                'due_date' => now()->addDays(14)->toDateString(),
                'status' => 'pending',
            ]
        );

        ContentReview::firstOrCreate(
            ['chapter_id' => $ch1->id, 'decision' => 'published'],
            ['reviewer_user_id' => $teacher->id, 'notes' => 'Approved for Class 4 English launch.', 'created_at' => now()->subDays(18)]
        );

        AuditLog::record('seed.completed', $platformAdmin->id, $stMarys->id, School::class, $stMarys->id, ['demo_ready' => true]);
    }
}
