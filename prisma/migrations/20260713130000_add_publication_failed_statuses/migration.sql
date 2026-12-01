ALTER TYPE "PublicationFormStatus" ADD VALUE 'publication_failed';
ALTER TYPE "PublicationFormSubmissionStatus" ADD VALUE 'publication_failed' BEFORE 'rejected';
