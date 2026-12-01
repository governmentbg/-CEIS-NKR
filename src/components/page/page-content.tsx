function PageContent({ children }: { children: React.ReactNode }) {
    return (
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col sm:px-6 sm:py-10 px-3 py-6">
            {children}
        </div>
    );
}

export default PageContent;
