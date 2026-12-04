/** "Developed by Calstins Ltd" with a link, shown at the foot of the app. */
export function Credit({ className = "" }: { className?: string }) {
  return (
    <p className={`py-4 text-center text-xs opacity-70 ${className}`}>
      Developed by{" "}
      <a href="https://www.calstins.com" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2 hover:opacity-100">Calstins Ltd</a>
    </p>
  );
}
