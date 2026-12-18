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
use App\Models\Exam;
use App\Models\ExamMark;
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
use App\Models\SchoolTextbook;
use App\Models\StudentChapterProgress;
use App\Models\Subscription;
use App\Models\Textbook;
use App\Models\TextbookVersion;
use App\Models\TimetableSlot;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\VocabularyNotebook;
use App\Models\WordSpan;
use App\Services\ChapterMediaGeneratorService;
use App\Services\SpacedRevisionService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Multi-Currency Qatar Base Plans (QAR primary; converted dynamically to USD/AED/SAR/GBP/INR)
        $plans = [
            [
                'code' => 'free',
                'name' => 'Free Explorer',
                'audience' => 'individual',
                'billing_cycle' => 'monthly',
                'price_inr' => 0,
                'currency' => 'QAR',
                'per_student_annual_inr' => null,
                'includes_erp' => false,
                'features' => [
                    'Sample international interactive chapters',
                    'Tap-to-understand Arabic, English, Malayalam & Hindi meanings',
                    'Limited practice quizzes & audio pronunciation',
                ],
            ],
            [
                'code' => 'student_basic',
                'name' => 'Student Basic',
                'audience' => 'individual',
                'billing_cycle' => 'monthly',
                'price_inr' => 29,
                'currency' => 'QAR',
                'per_student_annual_inr' => null,
                'includes_erp' => false,
                'features' => [
                    'Full chapters for selected international curriculum',
                    'Word meanings, IPA & Normal/Slow pronunciation',
                    'Personal vocabulary notebook & flashcards',
                ],
            ],
            [
                'code' => 'student_plus',
                'name' => 'Student Plus',
                'audience' => 'individual',
                'billing_cycle' => 'monthly',
                'price_inr' => 59,
                'currency' => 'QAR',
                'per_student_annual_inr' => null,
                'includes_erp' => false,
                'features' => [
                    'All International & Qatar curricula (Cambridge, IB, British, MOEHE, CBSE)',
                    'Personal AI Study Buddy & 4-mode interactive practice',
                    'Offline lesson downloads & parent weekly insights',
                ],
            ],
            [
                'code' => 'student_annual',
                'name' => 'Student Annual',
                'audience' => 'individual',
                'billing_cycle' => 'annual',
                'price_inr' => 499,
                'currency' => 'QAR',
                'per_student_annual_inr' => null,
                'includes_erp' => false,
                'features' => [
                    '12 months full Student Plus access (Save 30%)',
                    'Multi-language support (Arabic, English, Malayalam, Hindi)',
                    'Priority parent weekly progress & revision alerts',
                ],
            ],
            [
                'code' => 'school_starter',
                'name' => 'School Starter',
                'audience' => 'school',
                'billing_cycle' => 'annual',
                'price_inr' => 6500,
                'currency' => 'QAR',
                'per_student_annual_inr' => 25,
                'includes_erp' => false,
                'features' => [
                    'Interactive textbooks for all enrolled students',
                    'Unified Home + School student identity (zero duplicate billing)',
                    'Seat quota management & teacher review tools',
                ],
            ],
            [
                'code' => 'school_learning_plus',
                'name' => 'School Learning Plus',
                'audience' => 'school',
                'billing_cycle' => 'annual',
                'price_inr' => 25500,
                'currency' => 'QAR',
                'per_student_annual_inr' => 85,
                'includes_erp' => true,
                'features' => [
                    'Full international syllabus library (Cambridge, IB, British, Qatar MOEHE)',
                    'Digital diary, homework & daily attendance ERP',
                    'Parent multi-child app & school announcements',
                ],
            ],
            [
                'code' => 'school_erp_complete',
                'name' => 'School ERP Complete',
                'audience' => 'school',
                'billing_cycle' => 'annual',
                'price_inr' => 48000,
                'currency' => 'QAR',
                'per_student_annual_inr' => 160,
                'includes_erp' => true,
                'features' => [
                    'Complete Learning Studio + Full Multi-Tenant School ERP',
                    'Multi-currency tuition fee invoicing & receipts (QAR/USD/GBP)',
                    'Dedicated Doha onboarding & MOEHE compliance support',
                ],
            ],
        ];

        $planModels = [];
        foreach ($plans as $planData) {
            $planModels[$planData['code']] = Plan::updateOrCreate(['code' => $planData['code']], $planData);
        }

        // 2. Qatar Region International Schools (Multi-Tenant Isolation)
        $dohaIntl = School::updateOrCreate(['slug' => 'doha-international-academy'], [
            'name' => 'Doha International Academy, West Bay',
            'code' => 'DIA-DOH-01',
            'board_default' => 'Cambridge International',
            'email' => 'admissions@dohaintl.edu.qa',
            'phone' => '+974 4412 8890',
            'address' => 'Al Dafna, West Bay Diplomatic District',
            'city' => 'Doha',
            'state' => 'Ad Dawhah',
            'country' => 'Qatar',
            'currency' => 'QAR',
            'academic_year' => '2026-2027',
            'is_verified' => true,
            'status' => 'active',
        ]);

        $alWakrah = School::updateOrCreate(['slug' => 'al-wakrah-british-school'], [
            'name' => 'Al Wakrah British School',
            'code' => 'AWBS-WAK-02',
            'board_default' => 'British National Curriculum',
            'email' => 'office@alwakrahbritish.edu.qa',
            'phone' => '+974 4465 3210',
            'address' => 'Al Wukair Road, Zone 90',
            'city' => 'Al Wakrah',
            'state' => 'Al Wakrah',
            'country' => 'Qatar',
            'currency' => 'QAR',
            'academic_year' => '2026-2027',
            'is_verified' => true,
            'status' => 'pilot',
        ]);

        $lusailAcademy = School::updateOrCreate(['slug' => 'lusail-future-scholars'], [
            'name' => 'Lusail Future Scholars Academy',
            'code' => 'LFSA-LUS-03',
            'board_default' => 'IB (International Baccalaureate)',
            'email' => 'contact@lusailscholars.edu.qa',
            'phone' => '+974 4019 5500',
            'address' => 'Fox Hills North, Lusail City',
            'city' => 'Lusail',
            'state' => 'Al Daayen',
            'country' => 'Qatar',
            'currency' => 'QAR',
            'academic_year' => '2026-2027',
            'is_verified' => true,
            'status' => 'active',
        ]);

        // 3. Qatar Region Dummy Users across all 5 SaaS Roles (Password: Password123!)
        $password = Hash::make('Password123!');

        $platformAdmin = User::updateOrCreate(['email' => 'admin@schooltutoin.qa'], [
            'name' => 'Jerson George (Qatar SaaS Admin)',
            'password' => $password,
            'role' => 'platform_admin',
            'phone' => '+974 5500 1001',
            'preferred_language' => 'ar',
            'avatar_color' => 'indigo',
        ]);

        $schoolAdmin = User::updateOrCreate(['email' => 'principal@dohaintl.edu.qa'], [
            'name' => 'Dr. Fatima Al-Mansoori (Principal)',
            'password' => $password,
            'role' => 'school_admin',
            'phone' => '+974 5511 2233',
            'preferred_language' => 'ar',
            'avatar_color' => 'emerald',
        ]);

        $teacher = User::updateOrCreate(['email' => 'sarah.teacher@dohaintl.edu.qa'], [
            'name' => 'Sarah Jenkins (Year 4 Teacher)',
            'password' => $password,
            'role' => 'teacher',
            'phone' => '+974 5522 3344',
            'preferred_language' => 'en',
            'avatar_color' => 'amber',
        ]);

        $parent = User::updateOrCreate(['email' => 'khalid.parent@example.qa'], [
            'name' => 'Khalid Al-Thani (Parent)',
            'password' => $password,
            'role' => 'parent',
            'phone' => '+974 5588 9900',
            'preferred_language' => 'ar',
            'avatar_color' => 'rose',
        ]);

        $yusuf = User::updateOrCreate(['email' => 'yusuf.student@example.qa'], [
            'name' => 'Yusuf Al-Thani',
            'password' => $password,
            'role' => 'student',
            'preferred_language' => 'ar',
            'grade_level' => 'Year 4',
            'avatar_color' => 'sky',
        ]);

        $maryam = User::updateOrCreate(['email' => 'maryam.student@example.qa'], [
            'name' => 'Maryam Al-Thani',
            'password' => $password,
            'role' => 'student',
            'preferred_language' => 'ar',
            'grade_level' => 'Grade 8',
            'avatar_color' => 'violet',
        ]);

        $omar = User::updateOrCreate(['email' => 'omar.free@example.qa'], [
            'name' => 'Omar Hassan (Free Tier)',
            'password' => $password,
            'role' => 'student',
            'preferred_language' => 'ar',
            'grade_level' => 'Year 4',
            'avatar_color' => 'slate',
        ]);

        $school2Admin = User::updateOrCreate(['email' => 'principal@alwakrahbritish.edu.qa'], [
            'name' => 'David Clarke (Al Wakrah Principal)',
            'password' => $password,
            'role' => 'school_admin',
            'phone' => '+974 5533 4455',
            'preferred_language' => 'en',
            'avatar_color' => 'teal',
        ]);

        foreach ([
            [$dohaIntl->id, $schoolAdmin->id, 'school_admin', 'DIA-ADM-01'],
            [$dohaIntl->id, $teacher->id, 'teacher', 'DIA-TCH-104'],
            [$dohaIntl->id, $yusuf->id, 'student', 'DIA-Y4-001'],
            [$dohaIntl->id, $parent->id, 'parent', 'DIA-PAR-001'],
            [$alWakrah->id, $school2Admin->id, 'school_admin', 'AWBS-ADM-01'],
        ] as [$schoolId, $userId, $role, $code]) {
            SchoolMembership::updateOrCreate(
                ['school_id' => $schoolId, 'user_id' => $userId, 'role' => $role],
                ['member_code' => $code, 'is_active' => true, 'joined_at' => now()]
            );
        }

        ParentStudentLink::updateOrCreate(['parent_user_id' => $parent->id, 'student_user_id' => $yusuf->id], ['relationship' => 'father', 'is_primary' => true]);
        ParentStudentLink::updateOrCreate(['parent_user_id' => $parent->id, 'student_user_id' => $maryam->id], ['relationship' => 'father', 'is_primary' => true]);

        // 4. School Licenses (QAR) & Individual Subscription
        $dohaLicense = SchoolLicense::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'plan_id' => $planModels['school_learning_plus']->id],
            [
                'seat_quota' => 450,
                'seats_used' => 1,
                'includes_erp' => true,
                'status' => 'active',
                'starts_at' => now()->subDays(30),
                'ends_at' => now()->addMonths(11),
                'contract_amount_inr' => 38250,
                'currency' => 'QAR',
            ]
        );

        SchoolLicense::updateOrCreate(
            ['school_id' => $alWakrah->id, 'plan_id' => $planModels['school_learning_plus']->id],
            [
                'seat_quota' => 200,
                'seats_used' => 0,
                'includes_erp' => true,
                'status' => 'pilot',
                'starts_at' => now()->subDays(10),
                'ends_at' => now()->addDays(50),
                'contract_amount_inr' => 17000,
                'currency' => 'QAR',
            ]
        );

        SchoolLicense::updateOrCreate(
            ['school_id' => $lusailAcademy->id, 'plan_id' => $planModels['school_erp_complete']->id],
            [
                'seat_quota' => 300,
                'seats_used' => 0,
                'includes_erp' => true,
                'status' => 'active',
                'starts_at' => now()->subDays(15),
                'ends_at' => now()->addMonths(11),
                'contract_amount_inr' => 48000,
                'currency' => 'QAR',
            ]
        );

        SchoolSeatAllocation::updateOrCreate(
            ['school_license_id' => $dohaLicense->id, 'student_user_id' => $yusuf->id],
            ['school_id' => $dohaIntl->id, 'status' => 'active', 'assigned_at' => now()->subDays(25)]
        );

        $maryamSub = Subscription::updateOrCreate(
            ['student_user_id' => $maryam->id, 'plan_id' => $planModels['student_plus']->id],
            [
                'payer_user_id' => $parent->id,
                'status' => 'active',
                'starts_at' => now()->subDays(12),
                'ends_at' => now()->addDays(18),
                'auto_renew' => true,
                'provider' => 'card_gcc',
                'provider_subscription_id' => 'sub_qa_maryam_001',
            ]
        );

        Payment::updateOrCreate(['receipt_no' => 'QA-2026-1001'], [
            'user_id' => $parent->id,
            'subscription_id' => $maryamSub->id,
            'amount_inr' => 59,
            'currency' => 'QAR',
            'status' => 'paid',
            'razorpay_order_id' => 'ord_qa_1001',
            'razorpay_payment_id' => 'pay_qa_1001',
            'paid_at' => now()->subDays(12),
        ]);

        // 5. International & Qatar Region Curricula / Boards
        $cambridgeBoard = Board::updateOrCreate(['code' => 'CAMBRIDGE_INTL'], [
            'name' => 'Cambridge International (IGCSE / Primary)',
            'region' => 'International / Qatar',
            'description' => 'Cambridge Primary, Lower Secondary, and IGCSE pathways widely taught in Doha international schools.',
        ]);

        $ibBoard = Board::updateOrCreate(['code' => 'IB_WORLD'], [
            'name' => 'IB (International Baccalaureate)',
            'region' => 'Global / Qatar',
            'description' => 'Inquiry-driven PYP, MYP, and Diploma Programme curricula for international learners.',
        ]);

        $britishBoard = Board::updateOrCreate(['code' => 'BRITISH_UK'], [
            'name' => 'British National Curriculum',
            'region' => 'UK / GCC',
            'description' => 'EYFS through Key Stages 1–4 and A-Level standards across British schools in Qatar.',
        ]);

        $qatarBoard = Board::updateOrCreate(['code' => 'QATAR_MOEHE'], [
            'name' => 'Qatar National Curriculum (MOEHE)',
            'region' => 'State of Qatar',
            'description' => 'Ministry of Education and Higher Education Qatar standards with Arabic & English bilingual learning.',
        ]);

        Board::updateOrCreate(['code' => 'CBSE_INTL'], [
            'name' => 'CBSE International (GCC)',
            'region' => 'GCC / India',
            'description' => 'CBSE syllabus tailored for international & Indian community schools in Doha and GCC.',
        ]);

        $openPub = Publisher::updateOrCreate(['code' => 'TUTOIN_INTL_OPEN'], [
            'name' => 'School Tutoin International Open Press',
            'license_type' => 'open_licensed',
        ]);

        Publisher::updateOrCreate(['code' => 'GCC_PARTNER_PRESS'], [
            'name' => 'Gulf Academic Partner Press',
            'license_type' => 'publisher_licensed',
        ]);

        // Textbook 1: Cambridge Primary English — Year 4
        $eng4Book = Textbook::updateOrCreate(['title' => 'Cambridge Primary English — Year 4'], [
            'board_id' => $cambridgeBoard->id,
            'publisher_id' => $openPub->id,
            'syllabus_name' => 'Cambridge Primary Stage 4',
            'grade_level' => 'Year 4',
            'grade_band' => 'primary',
            'subject' => 'English',
            'language' => 'English',
            'cover_theme' => 'emerald',
            'is_free_sample' => true,
        ]);

        $eng4Ver = TextbookVersion::updateOrCreate(['textbook_id' => $eng4Book->id, 'version_number' => '1.0.0'], [
            'academic_year' => '2026-2027',
            'status' => 'published',
            'version_hash' => hash('sha256', 'cambridge-eng4-v1'),
            'published_at' => now()->subDays(20),
        ]);

        // Chapter 1 (Free Preview, Published)
        $ch1 = Chapter::updateOrCreate(
            ['textbook_version_id' => $eng4Ver->id, 'chapter_number' => 1],
            [
                'title' => 'The Little Bird Over Doha Pearl Garden',
                'slug' => 'the-little-bird-over-doha-pearl-garden',
                'summary' => 'A charming story following a curious little bird gliding over a sunlit Doha garden and resting beside a cool oasis stream bank, teaching descriptive vocabulary in English, Arabic, Malayalam, and Hindi.',
                'learning_objectives' => [
                    'Read descriptive international story paragraphs aloud with clear pronunciation',
                    'Understand contextual meanings in English, Arabic, Malayalam, and Hindi',
                    'Distinguish multiple meanings of words like "bank" using sentence clues',
                ],
                'key_concepts' => [
                    'Descriptive adjectives bring places alive (beautiful garden, gentle breeze)',
                    'Context clues tell us whether "bank" means a water edge (ضفة النهر) or a financial bank (بنك)',
                ],
                'slide_outline' => [
                    ['slide' => 1, 'title' => 'Morning Over the Garden', 'bullets' => ['Setting: Warm Doha morning sunlight', 'Character: Curious little bird']],
                    ['slide' => 2, 'title' => 'Multilingual Vocabulary', 'bullets' => ['beautiful — جميل — മനോഹരമായ', 'garden — حديقة — പൂന്തോട്ടം', 'bank — ضفة النهر — നദീതീരം']],
                    ['slide' => 3, 'title' => 'Gratitude & Nature', 'bullets' => ['Caring for green parks and coastal habitats', 'Story comprehension check']],
                ],
                'worksheet_items' => [
                    ['type' => 'word_match', 'instruction' => 'Match "beautiful", "curious", and "breeze" with their Arabic & English meanings.'],
                    ['type' => 'sentence_builder', 'instruction' => 'Write two sentences using the word "beautiful" to describe a park in Doha.'],
                    ['type' => 'pronunciation_drill', 'instruction' => 'Tap each highlighted word and repeat it slowly twice.'],
                ],
                'flashcards' => [
                    ['front' => 'beautiful (/ˈbjuːtɪfəl/)', 'back' => 'Very pretty or pleasing to see — جميل (AR) / മനോഹരമായ (ML)'],
                    ['front' => 'garden (/ˈɡɑːrdən/)', 'back' => 'A green space where flowers and palms grow — حديقة (AR)'],
                    ['front' => 'bank (/bæŋk/) [River Context]', 'back' => 'The land along the edge of a river — ضفة النهر (AR)'],
                    ['front' => 'curious (/ˈkjʊriəs/)', 'back' => 'Eager to learn or explore — فضولي (AR)'],
                ],
                'estimated_minutes' => 15,
                'is_free_preview' => true,
                'review_status' => 'published',
                'reviewed_by_user_id' => $teacher->id,
                'reviewed_at' => now()->subDays(18),
                'review_notes' => 'Verified Arabic, Malayalam, Hindi translations and Cambridge Year 4 readability.',
                'source_reference' => 'Stage 4 Unit 1, Pages 8–10',
                'ai_model_used' => 'school-tutoin-structured-v1',
                'version_hash' => hash('sha256', 'cambridge-eng4-ch1-v1'),
            ]
        );

        $ch1Paragraphs = [
            [
                'order_index' => 1,
                'page_number' => 8,
                'heading' => 'A Bright Doha Morning',
                'body_text' => 'The little bird flew over the beautiful garden. Golden sunlight warmed the blooming jasmine and bright desert roses near the courtyard.',
                'simple_explanation' => 'Early in the morning, a small bird flies above a lovely garden filled with warm sunlight and fresh flowers.',
                'illustration_caption' => 'A little bird gliding over colourful flowers bathed in golden morning sunlight.',
                'spans' => [
                    ['word' => 'beautiful', 'pos' => 'adjective', 'ipa' => '/ˈbjuːtɪfəl/', 'en' => 'Very pretty or pleasing to see.', 'ar' => 'جميل', 'ml' => 'മനോഹരമായ', 'hi' => 'सुंदर', 'ex' => 'The garden has beautiful flowers.', 'diff' => 'easy'],
                    ['word' => 'garden', 'pos' => 'noun', 'ipa' => '/ˈɡɑːrdən/', 'en' => 'A piece of land where flowers, palms, or plants grow.', 'ar' => 'حديقة', 'ml' => 'പൂന്തോട്ടം', 'hi' => 'बगीचा', 'ex' => 'Families stroll through the cool green garden after sunset.', 'diff' => 'easy'],
                    ['word' => 'sunlight', 'pos' => 'noun', 'ipa' => '/ˈsʌnlaɪt/', 'en' => 'The bright warm light that comes from the sun.', 'ar' => 'ضوء الشمس', 'ml' => 'സൂര്യപ്രകാശം', 'hi' => 'धूप', 'ex' => 'Morning sunlight sparkled across Doha Bay.', 'diff' => 'easy'],
                    ['word' => 'blooming', 'pos' => 'adjective', 'ipa' => '/ˈbluːmɪŋ/', 'en' => 'Opening up into fresh, healthy flowers.', 'ar' => 'متفتح', 'ml' => 'വിരിയുന്ന', 'hi' => 'खिलते हुए', 'ex' => 'Butterflies hovered above the blooming jasmine.', 'diff' => 'medium'],
                ],
            ],
            [
                'order_index' => 2,
                'page_number' => 9,
                'heading' => 'Beside the Sparkling Water',
                'body_text' => 'Feeling curious, the sparrow glided down to rest on the grassy river bank. A gentle breeze carried sweet music across the clear water.',
                'simple_explanation' => 'Wanting to explore more, the bird lands on the green edge beside the water while a soft wind blows over the stream.',
                'illustration_caption' => 'The bird resting on the green river bank as ripples move across the water.',
                'spans' => [
                    ['word' => 'curious', 'pos' => 'adjective', 'ipa' => '/ˈkjʊriəs/', 'en' => 'Eager to learn, see, or know more about something.', 'ar' => 'فضولي', 'ml' => 'ജിജ്ഞാസയുള്ള', 'hi' => 'जिज्ञासु', 'ex' => 'The curious student explored the science museum.', 'diff' => 'medium'],
                    ['word' => 'glided', 'pos' => 'verb', 'ipa' => '/ˈɡlaɪdɪd/', 'en' => 'Moved smoothly and quietly through the air without flapping hard.', 'ar' => 'انزلق في الهواء', 'ml' => 'തെന്നിനീങ്ങി', 'hi' => 'फिसलते हुए उड़ा', 'ex' => 'The falcon glided high above the dunes.', 'diff' => 'medium'],
                    ['word' => 'bank', 'pos' => 'noun', 'ipa' => '/bæŋk/', 'en' => 'The raised land along the side of a river or stream.', 'ar' => 'ضفة النهر', 'ml' => 'നദീതീരം', 'hi' => 'नदी का किनारा', 'ex' => 'Children sat under a palm tree on the grassy river bank.', 'diff' => 'medium'],
                    ['word' => 'gentle', 'pos' => 'adjective', 'ipa' => '/ˈdʒentəl/', 'en' => 'Soft, mild, and kind rather than rough or strong.', 'ar' => 'لطيف / ناعم', 'ml' => 'മൃദുവായ', 'hi' => 'कोमल', 'ex' => 'A gentle breeze cooled the Corniche walk.', 'diff' => 'easy'],
                    ['word' => 'breeze', 'pos' => 'noun', 'ipa' => '/briːz/', 'en' => 'A light, pleasant wind.', 'ar' => 'نسيم', 'ml' => 'ഇളംകാറ്റ്', 'hi' => 'मंद हवा', 'ex' => 'We enjoyed the evening sea breeze by the Pearl.', 'diff' => 'easy'],
                ],
            ],
            [
                'order_index' => 3,
                'page_number' => 10,
                'heading' => 'A Song of Gratitude',
                'body_text' => 'Before flying home, the bird sang a cheerful melody to thank nature for the shelter, fresh dates, and peaceful morning.',
                'simple_explanation' => 'Before returning to its nest, the happy bird sings a sweet song to show thankfulness for the trees, food, and calm morning.',
                'illustration_caption' => 'The bird singing joyfully on a date-palm branch.',
                'spans' => [
                    ['word' => 'cheerful', 'pos' => 'adjective', 'ipa' => '/ˈtʃɪrfəl/', 'en' => 'Noticeably happy, bright, and full of joy.', 'ar' => 'مبتهج', 'ml' => 'സന്തോഷമുള്ള', 'hi' => 'प्रसन्न', 'ex' => 'Her cheerful greeting brightened the classroom.', 'diff' => 'easy'],
                    ['word' => 'melody', 'pos' => 'noun', 'ipa' => '/ˈmelədi/', 'en' => 'A sequence of musical notes that sounds sweet and pleasant.', 'ar' => 'لحن', 'ml' => 'ഈണം', 'hi' => 'धुन', 'ex' => 'He hummed a lovely melody after music class.', 'diff' => 'medium'],
                    ['word' => 'shelter', 'pos' => 'noun', 'ipa' => '/ˈʃeltər/', 'en' => 'A safe place that protects from sun, wind, or danger.', 'ar' => 'مأوى', 'ml' => 'അഭയം', 'hi' => 'आश्रय', 'ex' => 'Tall date palms gave cool shelter from the afternoon sun.', 'diff' => 'medium'],
                    ['word' => 'peaceful', 'pos' => 'adjective', 'ipa' => '/ˈpiːsfəl/', 'en' => 'Quiet, calm, and free from disturbance.', 'ar' => 'هادئ / سلمي', 'ml' => 'ശാന്തമായ', 'hi' => 'शांतिपूर्ण', 'ex' => 'The school library is a peaceful place to read.', 'diff' => 'easy'],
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
                    'translations' => ['ar' => $sp['ar'], 'ml' => $sp['ml'], 'hi' => $sp['hi']],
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
                'prompt' => 'What does the word "beautiful" mean in "The little bird flew over the beautiful garden"?',
                'options' => ['Very pretty or pleasing to see', 'Very noisy and crowded', 'Dark and stormy', 'Extremely tall'],
                'correct_answer' => 'Very pretty or pleasing to see',
                'explanation' => '"Beautiful" (جميل / മനോഹരമായ) describes something very pretty or pleasing to see.',
                'source_page' => 8,
                'order_index' => 1,
            ],
            [
                'question_type' => 'mcq',
                'difficulty' => 'medium',
                'prompt' => 'In this story, what does the word "bank" refer to?',
                'options' => ['The raised land along the side of a river', 'A place where people deposit Qatari Riyals', 'A wooden bench in school', 'A bundle of flowers'],
                'correct_answer' => 'The raised land along the side of a river',
                'explanation' => 'Because the sentence says "grassy river bank", context tells us it means ضفة النهر (river edge).',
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
                'prompt' => 'The bird sang a cheerful melody to thank nature before flying home.',
                'options' => ['True', 'False'],
                'correct_answer' => 'True',
                'explanation' => 'Paragraph 3 describes the bird singing a cheerful melody in gratitude.',
                'source_page' => 10,
                'order_index' => 4,
            ],
        ] as $q) {
            Question::create(array_merge($q, ['chapter_id' => $ch1->id]));
        }

        // Chapter 2 (Paid, Published): Financial context of "bank"
        $ch2 = Chapter::updateOrCreate(
            ['textbook_version_id' => $eng4Ver->id, 'chapter_number' => 2],
            [
                'title' => 'A Visit to Doha Savings Bank',
                'slug' => 'a-visit-to-doha-savings-bank',
                'summary' => 'Noor visits a bank in West Bay with her father to learn how saving Qatari Riyals works, contrasting the financial meaning of "bank" (بنك) against "river bank".',
                'learning_objectives' => [
                    'Understand practical financial literacy words (bank, deposit, savings)',
                    'Compare contextual meanings of the word "bank" across different chapters',
                ],
                'key_concepts' => ['Saving regularly builds smart money habits', 'Context determines exact word meaning'],
                'slide_outline' => [
                    ['slide' => 1, 'title' => 'Inside Doha Bank', 'bullets' => ['Junior savings card', 'Counting Qatari Riyals']],
                ],
                'worksheet_items' => [
                    ['type' => 'compare', 'instruction' => 'Write two sentences showing both meanings of "bank" (ضفة النهر vs بنك).'],
                ],
                'flashcards' => [
                    ['front' => 'bank (/bæŋk/) [Financial]', 'back' => 'A safe institution where people keep and save money — بنك (AR)'],
                    ['front' => 'savings (/ˈseɪvɪŋz/)', 'back' => 'Money kept aside for future needs — مدخرات (AR)'],
                ],
                'estimated_minutes' => 12,
                'is_free_preview' => false,
                'review_status' => 'published',
                'reviewed_by_user_id' => $teacher->id,
                'reviewed_at' => now()->subDays(15),
                'source_reference' => 'Stage 4 Unit 2, Page 18',
                'ai_model_used' => 'school-tutoin-structured-v1',
                'version_hash' => hash('sha256', 'cambridge-eng4-ch2-v1'),
            ]
        );

        $ch2Para = Paragraph::updateOrCreate(
            ['chapter_id' => $ch2->id, 'order_index' => 1],
            [
                'page_number' => 18,
                'heading' => 'Opening a Junior Savings Account',
                'body_text' => 'On Saturday morning, Noor walked into the Doha bank with her father to deposit her Eid savings safely.',
                'simple_explanation' => 'Noor goes with her father to a financial bank so she can store her Eid gift money in a safe junior account.',
                'illustration_caption' => 'A friendly clerk handing Noor her junior savings passbook in Doha.',
            ]
        );
        $ch2Para->wordSpans()->delete();
        foreach ([
            ['word' => 'bank', 'pos' => 'noun', 'ipa' => '/bæŋk/', 'en' => 'A safe financial institution where people keep, save, and borrow money.', 'ar' => 'بنك (مصرف)', 'ml' => 'ബാങ്ക് (ധനകാര്യ സ്ഥാപനം)', 'hi' => 'बैंक', 'ex' => 'We visited the bank to deposit Qatari Riyals.', 'diff' => 'easy'],
            ['word' => 'deposit', 'pos' => 'verb', 'ipa' => '/dɪˈpɒzɪt/', 'en' => 'To place money into a bank account for safekeeping.', 'ar' => 'يودع', 'ml' => 'നിക്ഷേപിക്കുക', 'hi' => 'जमा करना', 'ex' => 'She decided to deposit her Eid gift money.', 'diff' => 'medium'],
            ['word' => 'savings', 'pos' => 'noun', 'ipa' => '/ˈseɪvɪŋz/', 'en' => 'Money that you keep aside instead of spending right away.', 'ar' => 'مدخرات', 'ml' => 'സമ്പാദ്യം', 'hi' => 'बचत', 'ex' => 'Regular savings help families plan for future goals.', 'diff' => 'easy'],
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
                'translations' => ['ar' => $sp['ar'], 'ml' => $sp['ml'], 'hi' => $sp['hi']],
                'simple_example' => $sp['ex'],
                'difficulty_level' => $sp['diff'],
            ]);
        }

        $ch2->questions()->delete();
        Question::create([
            'chapter_id' => $ch2->id,
            'question_type' => 'mcq',
            'difficulty' => 'easy',
            'prompt' => 'Why did Noor visit the Doha bank with her father?',
            'options' => ['To deposit her Eid savings safely', 'To go swimming by the river', 'To buy jasmine flowers', 'To borrow a storybook'],
            'correct_answer' => 'To deposit her Eid savings safely',
            'explanation' => 'Here, "bank" (بنك) is a financial institution where people deposit savings.',
            'source_page' => 18,
            'order_index' => 1,
        ]);

        // Textbook 2: IB MYP Integrated Science — Grade 8
        $sci8Book = Textbook::updateOrCreate(['title' => 'IB MYP Integrated Science — Grade 8'], [
            'board_id' => $ibBoard->id,
            'publisher_id' => $openPub->id,
            'syllabus_name' => 'IB MYP Year 3 Science',
            'grade_level' => 'Grade 8',
            'grade_band' => 'middle',
            'subject' => 'Science',
            'language' => 'English',
            'cover_theme' => 'indigo',
            'is_free_sample' => false,
        ]);

        $sci8Ver = TextbookVersion::updateOrCreate(['textbook_id' => $sci8Book->id, 'version_number' => '1.0.0'], [
            'academic_year' => '2026-2027',
            'status' => 'published',
            'version_hash' => hash('sha256', 'ib-sci8-v1'),
            'published_at' => now()->subDays(14),
        ]);

        $sciCh1 = Chapter::updateOrCreate(
            ['textbook_version_id' => $sci8Ver->id, 'chapter_number' => 1],
            [
                'title' => 'Photosynthesis, Solar Energy & Desert Plants',
                'slug' => 'photosynthesis-solar-energy-desert-plants',
                'summary' => 'Explore how green plants and Qatar mangroves convert abundant solar energy into glucose while releasing oxygen and conserving water through specialized stomata.',
                'learning_objectives' => [
                    'Write and balance the photosynthesis equation: 6CO2 + 6H2O + Sunlight -> C6H12O6 + 6O2',
                    'Explain how desert plants adapt stomata to reduce water loss in warm Gulf climates',
                ],
                'key_concepts' => [
                    'Formula: Carbon Dioxide + Water --(Sunlight / Chlorophyll)--> Glucose + Oxygen',
                    'Stomata open and close via guard cells to balance gas exchange and water conservation',
                ],
                'slide_outline' => [
                    ['slide' => 1, 'title' => 'Solar Kitchens in Nature', 'bullets' => ['Raw materials: CO2, Water, Sunlight', 'Chloroplasts & Chlorophyll']],
                    ['slide' => 2, 'title' => 'IB Exam Formula', 'bullets' => ['6CO2 + 6H2O -> C6H12O6 + 6O2', 'Desert plant adaptation in Qatar']],
                ],
                'worksheet_items' => [
                    ['type' => 'diagram_label', 'instruction' => 'Sketch a leaf cross-section and label chlorophyll and stomata.'],
                    ['type' => 'formula_practice', 'instruction' => 'Write the balanced chemical equation for photosynthesis.'],
                ],
                'flashcards' => [
                    ['front' => 'Photosynthesis', 'back' => 'Process by which green plants make food using sunlight — البناء الضوئي (AR)'],
                    ['front' => 'Chlorophyll', 'back' => 'Green pigment that traps solar energy — الكلوروفيل (AR)'],
                    ['front' => 'Stomata', 'back' => 'Microscopic pores on leaves for gas exchange — الثغور (AR)'],
                ],
                'estimated_minutes' => 20,
                'is_free_preview' => false,
                'review_status' => 'published',
                'reviewed_by_user_id' => $platformAdmin->id,
                'reviewed_at' => now()->subDays(12),
                'source_reference' => 'IB MYP Unit 1, Pages 1–4',
                'ai_model_used' => 'school-tutoin-structured-v1',
                'version_hash' => hash('sha256', 'ib-sci8-ch1-v1'),
            ]
        );

        $sciPara = Paragraph::updateOrCreate(
            ['chapter_id' => $sciCh1->id, 'order_index' => 1],
            [
                'page_number' => 1,
                'heading' => 'Solar Energy Into Food',
                'body_text' => 'During photosynthesis, green leaves use chlorophyll to capture sunlight and convert water and carbon dioxide into glucose while releasing oxygen through tiny stomata.',
                'simple_explanation' => 'Leaves work like natural solar panels: green chlorophyll traps sunlight to turn water and carbon dioxide into plant food (glucose) and fresh oxygen.',
                'illustration_caption' => 'Sunlight warming emerald leaves as CO2 enters and oxygen exits through stomata.',
            ]
        );
        $sciPara->wordSpans()->delete();
        foreach ([
            ['word' => 'photosynthesis', 'pos' => 'noun', 'ipa' => '/ˌfoʊtoʊˈsɪnθəsɪs/', 'en' => 'The biological process by which green plants make food from sunlight, water, and carbon dioxide.', 'ar' => 'البناء الضوئي', 'ml' => 'പ്രകാശസംശ്ലേഷണം', 'hi' => 'प्रकाश संश्लेषण', 'ex' => 'Photosynthesis sustains ecosystems around the globe.', 'diff' => 'hard'],
            ['word' => 'chlorophyll', 'pos' => 'noun', 'ipa' => '/ˈklɔːrəfɪl/', 'en' => 'The green pigment inside plant cells that absorbs light energy.', 'ar' => 'الكلوروفيل', 'ml' => 'ഹരിതകം', 'hi' => 'पर्णहरित', 'ex' => 'Chlorophyll captures abundant Qatar sunlight.', 'diff' => 'hard'],
            ['word' => 'glucose', 'pos' => 'noun', 'ipa' => '/ˈɡluːkoʊs/', 'en' => 'A simple sugar produced by plants as an energy-rich food source.', 'ar' => 'الجلوكوز', 'ml' => 'ഗ്ലൂക്കോസ്', 'hi' => 'ग्लूकोज़', 'ex' => 'Plants store extra glucose as starch.', 'diff' => 'medium'],
            ['word' => 'oxygen', 'pos' => 'noun', 'ipa' => '/ˈɒksɪdʒən/', 'en' => 'A life-supporting gas released by plants and breathed in by animals and humans.', 'ar' => 'الأكسجين', 'ml' => 'ഓക്സിജൻ', 'hi' => 'ऑक्सीजन', 'ex' => 'Coastal mangroves release fresh oxygen into the atmosphere.', 'diff' => 'easy'],
            ['word' => 'stomata', 'pos' => 'noun', 'ipa' => '/ˈstoʊmətə/', 'en' => 'Microscopic pores on plant leaves that allow gas exchange.', 'ar' => 'الثغور', 'ml' => 'ആസ്യരന്ധ്രങ്ങൾ', 'hi' => 'स्टोमाटा', 'ex' => 'Desert plants close stomata during peak midday heat.', 'diff' => 'hard'],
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
                'translations' => ['ar' => $sp['ar'], 'ml' => $sp['ml'], 'hi' => $sp['hi']],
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
            'explanation' => 'Chlorophyll (الكلوروفيل) inside chloroplasts captures light energy.',
            'source_page' => 1,
            'order_index' => 1,
        ]);

        // Textbook 3: Qatar National Social Studies — Grade 5 (Published Free Preview)
        $qatarSocBook = Textbook::updateOrCreate(['title' => 'Qatar Heritage & Modern World — Grade 5'], [
            'board_id' => $qatarBoard->id,
            'publisher_id' => $openPub->id,
            'syllabus_name' => 'Qatar MOEHE Social Studies',
            'grade_level' => 'Grade 5',
            'grade_band' => 'primary',
            'subject' => 'Social Studies',
            'language' => 'English',
            'cover_theme' => 'amber',
            'is_free_sample' => true,
        ]);

        $qatarSocVer = TextbookVersion::updateOrCreate(['textbook_id' => $qatarSocBook->id, 'version_number' => '1.0.0'], [
            'academic_year' => '2026-2027',
            'status' => 'published',
            'version_hash' => hash('sha256', 'qatar-soc5-v1'),
            'published_at' => now()->subDays(10),
        ]);

        $qSocCh1 = Chapter::updateOrCreate(
            ['textbook_version_id' => $qatarSocVer->id, 'chapter_number' => 1],
            [
                'title' => 'Pearling Heritage & Modern Lusail',
                'slug' => 'pearling-heritage-and-modern-lusail',
                'summary' => 'Discover how Qatar grew from historic pearl diving harbours and traditional dhow ships into a sustainable, modern innovation hub in Doha and Lusail.',
                'learning_objectives' => [
                    'Appreciate Qatar\'s maritime heritage and pearl diving history',
                    'Connect sustainability and smart city design to Qatar National Vision 2030',
                ],
                'key_concepts' => ['Traditional dhows connected Qatar to global trade routes', 'Modern Lusail blends heritage with clean energy'],
                'slide_outline' => [
                    ['slide' => 1, 'title' => 'Pearl Diving Heritage', 'bullets' => ['Traditional wooden dhows', 'Community cooperation']],
                    ['slide' => 2, 'title' => 'Qatar Vision 2030', 'bullets' => ['Education City & Lusail', 'Sustainability & innovation']],
                ],
                'worksheet_items' => [
                    ['type' => 'reflection', 'instruction' => 'Compare a historic harbour in Doha with modern Lusail Marina.'],
                ],
                'flashcards' => [
                    ['front' => 'heritage (/ˈherɪtɪdʒ/)', 'back' => 'Valued history and traditions passed down — تراث (AR)'],
                    ['front' => 'sustainability (/səˌsteɪnəˈbɪləti/)', 'back' => 'Protecting natural resources for future generations — الاستدامة (AR)'],
                ],
                'estimated_minutes' => 14,
                'is_free_preview' => true,
                'review_status' => 'published',
                'reviewed_by_user_id' => $schoolAdmin->id,
                'reviewed_at' => now()->subDays(8),
                'source_reference' => 'Qatar MOEHE Unit 1, Page 6',
                'ai_model_used' => 'school-tutoin-structured-v1',
                'version_hash' => hash('sha256', 'qatar-soc5-ch1'),
            ]
        );

        $qSocPara = Paragraph::updateOrCreate(
            ['chapter_id' => $qSocCh1->id, 'order_index' => 1],
            [
                'page_number' => 6,
                'heading' => 'From Pearl Harbours to Smart Cities',
                'body_text' => 'Generations of Qatari sailors built a proud maritime heritage along the Gulf coast, and today modern Lusail blends that history with solar energy and sustainability.',
                'simple_explanation' => 'Qatar honors its historic sea-faring past while building clean, futuristic cities like Lusail for tomorrow.',
            ]
        );
        $qSocPara->wordSpans()->delete();
        foreach ([
            ['word' => 'heritage', 'pos' => 'noun', 'ipa' => '/ˈherɪtɪdʒ/', 'en' => 'Valued traditions, history, and culture passed down across generations.', 'ar' => 'تراث', 'ml' => 'പൈതൃകം', 'hi' => 'विरासत', 'ex' => 'Museums in Doha preserve Qatari heritage.', 'diff' => 'medium'],
            ['word' => 'energy', 'pos' => 'noun', 'ipa' => '/ˈenərdʒi/', 'en' => 'Power used to light homes, run transport, and build cities.', 'ar' => 'طاقة', 'ml' => 'ഊർജ്ജം', 'hi' => 'ऊर्जा', 'ex' => 'Clean solar energy powers modern stadiums and schools.', 'diff' => 'easy'],
            ['word' => 'sustainability', 'pos' => 'noun', 'ipa' => '/səˌsteɪnəˈbɪləti/', 'en' => 'Using resources wisely so future generations can thrive.', 'ar' => 'الاستدامة', 'ml' => 'സുസ്ഥിരത', 'hi' => 'स्थिरता', 'ex' => 'Green tram networks promote urban sustainability in Lusail.', 'diff' => 'hard'],
        ] as $sp) {
            $offset = stripos($qSocPara->body_text, $sp['word']);
            WordSpan::create([
                'paragraph_id' => $qSocPara->id,
                'start_offset' => $offset,
                'end_offset' => $offset + strlen($sp['word']),
                'surface_word' => substr($qSocPara->body_text, $offset, strlen($sp['word'])),
                'lemma' => strtolower($sp['word']),
                'part_of_speech' => $sp['pos'],
                'ipa_phonetic' => $sp['ipa'],
                'meaning_en' => $sp['en'],
                'translations' => ['ar' => $sp['ar'], 'ml' => $sp['ml'], 'hi' => $sp['hi']],
                'simple_example' => $sp['ex'],
                'difficulty_level' => $sp['diff'],
            ]);
        }

        $qSocCh1->questions()->delete();
        Question::create([
            'chapter_id' => $qSocCh1->id,
            'question_type' => 'mcq',
            'difficulty' => 'easy',
            'prompt' => 'What does the word "heritage" mean?',
            'options' => ['Valued traditions and history passed down across generations', 'A type of desert storm', 'A modern subway ticket', 'A science laboratory tool'],
            'correct_answer' => 'Valued traditions and history passed down across generations',
            'explanation' => '"Heritage" (تراث) refers to history, culture, and traditions preserved across generations.',
            'source_page' => 6,
            'order_index' => 1,
        ]);

        // Textbook 4: Pending Teacher Review Chapter (British Curriculum Maths — Year 4)
        $math4Book = Textbook::updateOrCreate(['title' => 'British Primary Mathematics — Year 4'], [
            'board_id' => $britishBoard->id,
            'publisher_id' => $openPub->id,
            'syllabus_name' => 'UK Key Stage 2 Maths',
            'grade_level' => 'Year 4',
            'grade_band' => 'primary',
            'subject' => 'Mathematics',
            'language' => 'English',
            'cover_theme' => 'amber',
            'is_free_sample' => false,
        ]);

        $math4Ver = TextbookVersion::updateOrCreate(['textbook_id' => $math4Book->id, 'version_number' => '1.0.0'], [
            'academic_year' => '2026-2027',
            'status' => 'in_review',
            'version_hash' => hash('sha256', 'uk-math4-v1'),
        ]);

        $mathDraft = Chapter::updateOrCreate(
            ['textbook_version_id' => $math4Ver->id, 'chapter_number' => 1],
            [
                'title' => 'Fractions & Qatari Riyal Sharing',
                'slug' => 'fractions-and-qatari-riyal-sharing',
                'summary' => 'AI-drafted Year 4 Maths lesson using Qatari Riyals and equal sharing examples. Pending teacher verification before publishing.',
                'learning_objectives' => ['Identify equal parts of a whole', 'Divide QAR amounts into halves and quarters'],
                'key_concepts' => ['Numerator counts selected parts; denominator counts total equal parts'],
                'estimated_minutes' => 15,
                'is_free_preview' => false,
                'review_status' => 'in_review',
                'source_reference' => 'KS2 Maths Unit 3 Draft PDF',
                'ai_model_used' => 'school-tutoin-structured-v1',
                'version_hash' => hash('sha256', 'uk-math4-ch1-draft'),
            ]
        );

        $mathPara = Paragraph::updateOrCreate(
            ['chapter_id' => $mathDraft->id, 'order_index' => 1],
            [
                'page_number' => 24,
                'heading' => 'Sharing Equally',
                'body_text' => 'When four friends share one large flatbread into four equal pieces, each piece is a fraction called one-quarter.',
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
            'translations' => ['ar' => 'كسر رياضي', 'ml' => 'ഭിന്നസംഖ്യ', 'hi' => 'भिन्न'],
            'simple_example' => 'Half of 10 Qatari Riyals is written as the fraction 1/2 (5 QAR).',
            'difficulty_level' => 'easy',
        ]);

        // Seed Student Progress & Saved Word for Yusuf
        if ($firstWordSpan) {
            VocabularyNotebook::updateOrCreate(
                ['student_user_id' => $yusuf->id, 'word_span_id' => $firstWordSpan->id],
                ['chapter_id' => $ch1->id, 'mastery_status' => 'familiar', 'notes' => 'Learned in Cambridge Year 4 Chapter 1', 'saved_at' => now()->subDays(2)]
            );
        }

        StudentChapterProgress::updateOrCreate(
            ['student_user_id' => $yusuf->id, 'chapter_id' => $ch1->id],
            [
                'paragraphs_read_count' => 3,
                'words_tapped_count' => 11,
                'quiz_attempts_count' => 1,
                'best_quiz_score_pct' => 75,
                'weak_topics' => ['Contextual meaning of bank (river vs financial)'],
                'completed_at' => now()->subDay(),
                'last_accessed_at' => now()->subHours(3),
            ]
        );

        // 6. Doha International Academy ERP Seed Data
        $year4A = Classroom::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'name' => 'Year 4 - Falcon (A)'],
            ['grade_level' => 'Year 4', 'section' => 'A', 'academic_year' => '2026-2027', 'class_teacher_user_id' => $teacher->id]
        );

        Classroom::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'name' => 'Grade 8 - Pearl (B)'],
            ['grade_level' => 'Grade 8', 'section' => 'B', 'academic_year' => '2026-2027', 'class_teacher_user_id' => $teacher->id]
        );

        ClassroomEnrollment::updateOrCreate(
            ['classroom_id' => $year4A->id, 'student_user_id' => $yusuf->id],
            ['school_id' => $dohaIntl->id, 'roll_number' => 'DIA-04A-01', 'status' => 'active']
        );

        Attendance::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'classroom_id' => $year4A->id, 'student_user_id' => $yusuf->id, 'attendance_date' => now()->toDateString()],
            ['status' => 'present', 'remarks' => 'Excellent reading fluency in English', 'marked_by_user_id' => $teacher->id]
        );

        Attendance::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'classroom_id' => $year4A->id, 'student_user_id' => $yusuf->id, 'attendance_date' => now()->subDay()->toDateString()],
            ['status' => 'present', 'remarks' => null, 'marked_by_user_id' => $teacher->id]
        );

        DiaryEntry::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'classroom_id' => $year4A->id, 'title' => 'Read Chapter 1 & Practice Arabic/English Words'],
            [
                'teacher_user_id' => $teacher->id,
                'subject' => 'English',
                'entry_type' => 'homework',
                'description' => 'Open "The Little Bird Over Doha Pearl Garden" in School Tutoin, listen to the slow pronunciation of beautiful, curious, and breeze, and complete the interactive quiz.',
                'chapter_id' => $ch1->id,
                'due_date' => now()->addDays(2)->toDateString(),
            ]
        );

        Notice::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'title' => 'Qatar Digital Learning Portal Launch — Unified Student Access'],
            [
                'classroom_id' => null,
                'author_user_id' => $schoolAdmin->id,
                'body' => 'Dear Parents, all Doha International Academy students now enjoy full home and school access to Cambridge, IB, and Qatar National interactive textbooks under our annual school license — no extra family subscription needed.',
                'priority' => 'important',
                'published_at' => now()->subDays(1),
            ]
        );

        FeeInvoice::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'student_user_id' => $yusuf->id, 'title' => 'Term 2 Tuition & Digital Learning Fee'],
            [
                'amount_inr' => 8500,
                'discount_inr' => 500,
                'currency' => 'QAR',
                'due_date' => now()->addDays(14)->toDateString(),
                'status' => 'pending',
            ]
        );

        // Seed Weekly Qatar Sun–Thu Class Timetable for Year 4-A
        $timetableRows = [
            ['Sunday', '08:00 - 08:45', 'English', $teacher->name, 'Room 204', false],
            ['Sunday', '09:00 - 09:45', 'Mathematics', 'Mr. Tariq Mansour', 'Room 204', false],
            ['Sunday', '10:15 - 11:00', 'Science', 'Ms. Amina Farooq', 'Lab 1', false],
            ['Monday', '08:00 - 08:45', 'Arabic', 'Ustadh Bilal Al-Naimi', 'Room 204', false],
            ['Monday', '09:00 - 09:45', 'English', $teacher->name, 'Room 204', false],
            ['Tuesday', '08:00 - 08:45', 'Science', 'Ms. Amina Farooq', 'Lab 1', false],
            ['Tuesday', '09:00 - 09:45', 'Mathematics', 'Mr. Tariq Mansour', 'Room 204', false],
            ['Wednesday', '08:00 - 08:45', 'English', $teacher->name, 'Room 204', false],
            ['Wednesday', '10:15 - 11:00', 'Islamic Studies', 'Ustadh Bilal Al-Naimi', 'Room 204', false],
            ['Thursday', '08:00 - 08:45', 'Science Revision', 'Ms. Amina Farooq', 'Lab 1', false],
            ['Thursday', '09:00 - 09:45', 'Term 2 English Assessment', $teacher->name, 'Exam Hall A', true],
        ];
        foreach ($timetableRows as [$day, $time, $sub, $tName, $room, $isExam]) {
            TimetableSlot::updateOrCreate(
                [
                    'school_id' => $dohaIntl->id,
                    'classroom_id' => $year4A->id,
                    'day_of_week' => $day,
                    'period_time' => $time,
                ],
                [
                    'subject' => $sub,
                    'teacher_name' => $tName,
                    'room' => $room,
                    'is_exam_slot' => $isExam,
                    'exam_date' => $isExam ? now()->addDays(10)->toDateString() : null,
                ]
            );
        }

        // Seed Term 1 Exams & Report Card Marks for Yusuf
        $engExam = Exam::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'classroom_id' => $year4A->id, 'title' => 'Term 1 Reading & Vocabulary Assessment', 'subject' => 'English'],
            [
                'term' => 'Term 1',
                'exam_date' => now()->subDays(10)->toDateString(),
                'max_marks' => 100,
                'passing_marks' => 40,
                'status' => 'published',
                'created_by_user_id' => $teacher->id,
            ]
        );
        $sciExam = Exam::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'classroom_id' => $year4A->id, 'title' => 'Term 1 Plants & Sunlight Practical', 'subject' => 'Science'],
            [
                'term' => 'Term 1',
                'exam_date' => now()->subDays(7)->toDateString(),
                'max_marks' => 100,
                'passing_marks' => 40,
                'status' => 'published',
                'created_by_user_id' => $teacher->id,
            ]
        );
        $mathExam = Exam::updateOrCreate(
            ['school_id' => $dohaIntl->id, 'classroom_id' => $year4A->id, 'title' => 'Term 1 Fractions & QAR Money Skills', 'subject' => 'Mathematics'],
            [
                'term' => 'Term 1',
                'exam_date' => now()->subDays(4)->toDateString(),
                'max_marks' => 100,
                'passing_marks' => 40,
                'status' => 'published',
                'created_by_user_id' => $teacher->id,
            ]
        );

        foreach ([
            [$engExam, 92, 'Excellent contextual vocabulary mastery and pronunciation!'],
            [$sciExam, 86, 'Strong understanding of photosynthesis and desert plant adaptation.'],
            [$mathExam, 78, 'Good progress on fractions; keep practicing timed revision quizzes.'],
        ] as [$examModel, $score, $remark]) {
            ExamMark::updateOrCreate(
                ['exam_id' => $examModel->id, 'student_user_id' => $yusuf->id],
                [
                    'school_id' => $dohaIntl->id,
                    'marks_obtained' => $score,
                    'grade' => ExamMark::computeGrade($score, $examModel->max_marks),
                    'remarks' => $remark,
                    'graded_by_user_id' => $teacher->id,
                ]
            );
        }

        // Seed Live In-App Notifications for Parent, Student & School Admin
        UserNotification::firstOrCreate(
            ['user_id' => $parent->id, 'title' => 'Term 1 Report Card Published for Yusuf'],
            [
                'school_id' => $dohaIntl->id,
                'type' => 'exam',
                'body' => 'Yusuf scored 92% in English, 86% in Science, and 78% in Mathematics. Open Parent Portal to view & print the report card.',
                'action_url' => '/parent',
            ]
        );
        UserNotification::firstOrCreate(
            ['user_id' => $parent->id, 'title' => 'New Homework Assigned: English Year 4-A'],
            [
                'school_id' => $dohaIntl->id,
                'type' => 'homework',
                'body' => 'Please review and acknowledge Yusuf\'s reading homework due in 2 days.',
                'action_url' => '/parent',
            ]
        );
        UserNotification::firstOrCreate(
            ['user_id' => $yusuf->id, 'title' => 'Welcome to Your Interactive Bookshelf!'],
            [
                'school_id' => $dohaIntl->id,
                'type' => 'system',
                'body' => 'Try the new Microphone Reading Practice & Adaptive Weak-Topic Quiz inside your Student Studio.',
                'action_url' => '/student',
            ]
        );

        ContentReview::firstOrCreate(
            ['chapter_id' => $ch1->id, 'decision' => 'published'],
            ['reviewer_user_id' => $teacher->id, 'notes' => 'Approved for Cambridge Year 4 launch in Doha.', 'created_at' => now()->subDays(18)]
        );

        // Populate AI Cover Images, Revision Notes, Audio Lessons & Cartoon Video Storyboards for all seeded chapters
        $mediaGen = app(ChapterMediaGeneratorService::class);
        foreach (Chapter::with(['textbookVersion.textbook', 'paragraphs.wordSpans'])->get() as $seededChapter) {
            $tb = $seededChapter->textbookVersion?->textbook;
            $pList = $seededChapter->paragraphs->map(fn ($p) => [
                'heading' => $p->heading,
                'page_number' => $p->page_number,
                'body_text' => $p->body_text,
                'simple_explanation' => $p->simple_explanation,
                'word_spans' => $p->wordSpans->map(fn ($w) => [
                    'surface_word' => $w->surface_word,
                    'ipa_phonetic' => $w->ipa_phonetic,
                    'meaning_en' => $w->meaning_en,
                    'translations' => $w->translations ?? [],
                ])->all(),
            ])->all();

            $topWords = collect($pList)->flatMap(fn ($p) => $p['word_spans'])->take(6)->values()->all();

            $seededChapter->update([
                'cover_image_url' => $seededChapter->cover_image_url ?: $mediaGen->generateCoverImage(
                    $seededChapter->title,
                    $tb?->subject ?? 'English',
                    $tb?->grade_level ?? 'Year 4',
                    $pList[0]['body_text'] ?? ''
                ),
                'revision_notes' => $mediaGen->generateRevisionNotes($seededChapter->title, $pList, $topWords),
                'audio_lesson' => $mediaGen->generateAudioLesson($seededChapter->title, $pList, $seededChapter->summary ?? $seededChapter->title),
                'cartoon_video_scenes' => $mediaGen->generateCartoonVideo($seededChapter->title, $pList, $topWords, $tb?->subject ?? 'English'),
                'source_pages' => $mediaGen->buildInteractiveSourcePages($seededChapter),
            ]);
        }

        AuditLog::record('seed.qatar_region_completed', $platformAdmin->id, $dohaIntl->id, School::class, $dohaIntl->id, ['region' => 'Qatar', 'currency' => 'QAR']);

        // 7. Seed Multi-Publisher Tuition Center Tenant ("Doha Smart Tuition Center") + Textbook Selection + 4-Day Spaced Revision
        $tuitionCenter = School::updateOrCreate(['slug' => 'doha-smart-tuition-center'], [
            'name' => 'Doha Smart Tuition Center',
            'code' => 'DSTC-QA-01',
            'organization_type' => 'tuition_center',
            'board_default' => 'Cambridge International',
            'email' => 'hello@dohasmarttuition.qa',
            'phone' => '+974 4412 8899',
            'city' => 'Doha',
            'state' => 'Al Sadd',
            'country' => 'Qatar',
            'currency' => 'QAR',
            'academic_year' => '2026-2027',
            'is_verified' => true,
            'status' => 'active',
        ]);

        $tuitionAdmin = User::updateOrCreate(['email' => 'tuition@dohasmart.qa'], [
            'name' => 'Mr. Faisal Al-Sulaiman (Tuition Director)',
            'password' => Hash::make('Password123!'),
            'role' => 'school_admin',
            'phone' => '+974 5598 7766',
            'preferred_language' => 'ar',
            'avatar_color' => 'amber',
            'is_active' => true,
        ]);

        SchoolMembership::updateOrCreate(
            ['school_id' => $tuitionCenter->id, 'user_id' => $tuitionAdmin->id],
            ['role' => 'school_admin', 'member_code' => 'TC-DIR-01', 'is_active' => true]
        );

        SchoolLicense::updateOrCreate(
            ['school_id' => $tuitionCenter->id, 'status' => 'active'],
            [
                'plan_id' => $planModels['school_learning_plus']->id,
                'seat_quota' => 80,
                'seats_used' => 1,
                'max_textbooks' => 6,
                'includes_erp' => true,
                'starts_at' => now()->subDays(10),
                'ends_at' => now()->addYear(),
                'contract_amount_inr' => 12000,
                'currency' => 'QAR',
            ]
        );

        Classroom::updateOrCreate(
            ['school_id' => $tuitionCenter->id, 'name' => 'Evening Batch — Year 4 Cambridge'],
            ['grade_level' => 'Year 4', 'section' => 'E1', 'academic_year' => '2026-2027', 'class_teacher_user_id' => $tuitionAdmin->id]
        );

        Classroom::updateOrCreate(
            ['school_id' => $tuitionCenter->id, 'name' => 'Weekend Batch — Grade 5 Science & Math'],
            ['grade_level' => 'Grade 5', 'section' => 'W1', 'academic_year' => '2026-2027', 'class_teacher_user_id' => $tuitionAdmin->id]
        );

        // Pre-select textbooks for both Doha International Academy & Doha Smart Tuition Center
        foreach (Textbook::limit(2)->get() as $tb) {
            SchoolTextbook::firstOrCreate(
                ['school_id' => $dohaIntl->id, 'textbook_id' => $tb->id],
                ['selected_by_user_id' => $schoolAdmin->id, 'is_active' => true]
            );
            SchoolTextbook::firstOrCreate(
                ['school_id' => $tuitionCenter->id, 'textbook_id' => $tb->id],
                ['selected_by_user_id' => $tuitionAdmin->id, 'is_active' => true]
            );
        }

        // Enrich a seeded paragraph with memorable Years & Numbers (1971, 2030, 21%, 78%, 365 days)
        $scienceChapter = Chapter::with('paragraphs')->where('slug', 'photosynthesis-solar-energy-desert-plants')->first();
        if ($scienceChapter && $scienceChapter->paragraphs->first()) {
            $firstP = $scienceChapter->paragraphs->first();
            if (! str_contains($firstP->body_text, '21%')) {
                $firstP->update([
                    'body_text' => $firstP->body_text.' Scientists discovered in 1779 that green plants help maintain 21% oxygen and 78% nitrogen in Earth\'s air across all 365 days of the year, supporting Qatar National Vision 2030 sustainability goals.',
                ]);
            }
        }

        // Seed 4-Day Spaced Concept Revision Schedule for Yusuf so it shows immediately!
        $spaced = app(SpacedRevisionService::class);
        $spaced->scheduleFourDayLoop($yusuf, $ch1);
        if ($scienceChapter) {
            $spaced->scheduleFourDayLoop($yusuf, $scienceChapter);
        }
    }
}
