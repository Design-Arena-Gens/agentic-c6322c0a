export const metadata = {
  title: "TAAN Members Scraper",
  description: "Extract contact details of TAAN members",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, Helvetica, Arial' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '24px' }}>{children}</div>
      </body>
    </html>
  );
}
