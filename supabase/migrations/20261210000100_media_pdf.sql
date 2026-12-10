-- Let people upload a PDF of the original recipe (cookbook page, printed recipe, scanned card)
-- next to photos. Photos are converted to JPEG in the browser; HEIC/HEIF stay allowed for older clients.
update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']
where id = 'recipe-media';
