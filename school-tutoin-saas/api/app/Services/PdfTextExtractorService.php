<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Smalot\PdfParser\Parser;

class PdfTextExtractorService
{
    public const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'bmp', 'avif', 'svg', 'tif', 'tiff'];

    public const TEXT_EXTENSIONS = ['txt', 'md', 'csv', 'rtf'];

    /**
     * Stores an uploaded chapter PDF, Image (JPG/PNG/WEBP/GIF/BMP), or Text file
     * and extracts clean chapter text (PDF parser, UTF-8 reader, or Gemini Vision OCR when enabled).
     *
     * @return array{
     *   stored_path: string,
     *   original_name: string,
     *   extracted_text: string,
     *   page_count: int,
     *   source_type: string,
     *   mime_type: string
     * }
     */
    public function storeAndExtract(UploadedFile $file, string $provider = 'demo'): array
    {
        $originalName = $file->getClientOriginalName();
        $ext = Str::lower($file->getClientOriginalExtension() ?: $file->guessExtension() ?: 'pdf');
        $mimeType = (string) ($file->getMimeType() ?: $file->getClientMimeType() ?: 'application/octet-stream');
        $safeBase = Str::slug(pathinfo($originalName, PATHINFO_FILENAME)) ?: 'chapter-source';
        $safeName = now()->format('Ymd_His').'_'.Str::random(6).'_'.$safeBase.'.'.$ext;

        $targetDir = public_path('uploaded-pdfs');
        if (! File::exists($targetDir)) {
            File::makeDirectory($targetDir, 0755, true);
        }

        $file->move($targetDir, $safeName);
        $fullPath = $targetDir.DIRECTORY_SEPARATOR.$safeName;
        $publicUrl = '/uploaded-pdfs/'.$safeName;

        $extractedText = '';
        $pageCount = 1;
        $sourceType = 'pdf';

        if ($ext === 'pdf') {
            $sourceType = 'pdf';
            if (class_exists(Parser::class)) {
                try {
                    $parser = new Parser;
                    $pdf = $parser->parseFile($fullPath);
                    $pages = $pdf->getPages();
                    $pageCount = max(1, count($pages));
                    $chunks = [];
                    foreach ($pages as $page) {
                        $pageText = trim((string) $page->getText());
                        if ($pageText !== '') {
                            $chunks[] = $pageText;
                        }
                    }
                    $extractedText = trim(implode("\n\n", $chunks));
                } catch (\Throwable) {
                    $extractedText = '';
                }
            }
        } elseif (in_array($ext, self::IMAGE_EXTENSIONS, true) || str_starts_with($mimeType, 'image/')) {
            $sourceType = 'image';
            $extractedText = $this->extractTextFromImage($fullPath, $mimeType, $provider);
        } elseif (in_array($ext, self::TEXT_EXTENSIONS, true) || str_starts_with($mimeType, 'text/')) {
            $sourceType = 'text';
            $extractedText = trim((string) File::get($fullPath));
        }

        if ($extractedText !== '') {
            $extractedText = preg_replace("/\r\n|\r/", "\n", $extractedText) ?? $extractedText;
            $extractedText = preg_replace("/[ \t]+/", ' ', $extractedText) ?? $extractedText;
            $extractedText = preg_replace("/\n{3,}/", "\n\n", $extractedText) ?? $extractedText;
        }

        return [
            'stored_path' => $publicUrl,
            'original_name' => $originalName,
            'extracted_text' => trim($extractedText),
            'page_count' => $pageCount,
            'source_type' => $sourceType,
            'mime_type' => $mimeType,
        ];
    }

    /**
     * Attempts real Vision OCR using Gemini when configured, gracefully returning '' in demo/offline mode.
     */
    private function extractTextFromImage(string $fullPath, string $mimeType, string $provider): string
    {
        $apiKey = env('GEMINI_API_KEY');
        if (! $apiKey || $provider !== 'gemini') {
            return '';
        }

        try {
            $imageBytes = File::get($fullPath);
            $model = env('GEMINI_MODEL', 'gemini-2.0-flash');
            $safeMime = str_starts_with($mimeType, 'image/') ? $mimeType : 'image/jpeg';

            $response = Http::timeout(25)->post(
                "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}",
                [
                    'contents' => [[
                        'parts' => [
                            [
                                'text' => 'Extract all readable textbook chapter paragraphs from this page image verbatim, preserving paragraph breaks with blank lines. Do not add commentary.',
                            ],
                            [
                                'inline_data' => [
                                    'mime_type' => $safeMime,
                                    'data' => base64_encode($imageBytes),
                                ],
                            ],
                        ],
                    ]],
                ]
            );

            if ($response->successful()) {
                return trim((string) data_get($response->json(), 'candidates.0.content.parts.0.text', ''));
            }
        } catch (\Throwable) {
            return '';
        }

        return '';
    }
}
