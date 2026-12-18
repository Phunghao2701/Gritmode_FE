export default function SectionHeading({ children, action, variant = 'default' }) {
  const colorClass = variant === 'inverse'
    ? 'text-white'
    : 'text-black dark:text-white';

  return (
    <div className={`mb-4 flex items-center justify-between gap-3 ${colorClass}`}>
      <h2 className="m-0 font-sans text-2xl font-black uppercase leading-none tracking-[0.12em] sm:text-4xl">
        {children}
      </h2>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
