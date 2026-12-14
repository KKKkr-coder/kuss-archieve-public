-- Add JSON tags array column to posts for blog categorization
ALTER TABLE posts ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
