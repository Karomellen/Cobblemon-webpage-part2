update storage.buckets
set file_size_limit = 8000000
where id = 'archive-images';
