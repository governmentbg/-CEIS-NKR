-- AlterEnum
ALTER TYPE "ApplicationLogModuleType" ADD VALUE 'FileAndFolder';
ALTER TYPE "ApplicationLogModuleType" ADD VALUE 'PublicContent';
ALTER TYPE "ApplicationLogModuleType" ADD VALUE 'News';

-- AlterEnum
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateFolder';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'RenameFolder';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'DeleteFolder';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'ChangeFolderVisibility';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdateFolderAccess';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateFileEntry';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'RenameFileEntry';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'DeleteFileEntry';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'ChangeFileVisibility';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreatePublicContentItem';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdatePublicContentItem';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'DeletePublicContentItem';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdatePublicContentItemVisibility';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateNewsArticle';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdateNewsArticle';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'DeleteNewsArticle';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'ChangeNewsArticleVisibility';
