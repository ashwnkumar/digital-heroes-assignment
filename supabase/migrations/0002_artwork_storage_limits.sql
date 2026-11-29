UPDATE storage.buckets
SET
  file_size_limit = 26214400,
  allowed_mime_types = ARRAY[
    'application/pdf',
    'image/svg+xml',
    'application/illustrator',
    'application/postscript',
    'application/vnd.adobe.illustrator',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
WHERE id = 'artwork-uploads';
