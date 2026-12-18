export default function SectionHeading({ children, action, variant = 'default', size = 'default' }) {
  const colorClass = variant === 'inverse'
    ? 'text-white'
    : 'text-black dark:text-white';
  const isCompact = size === 'new-arrivals' || size === 'motion' || size === 'collection';

  return (
    <div className={`mb-4 flex items-center justify-between gap-3 ${isCompact ? 'lg:mb-5' : ''} ${colorClass}`}>
      <h2 className={`m-0 font-sans font-black uppercase leading-none ${isCompact ? 'text-xl tracking-[0.04em] md:text-2xl lg:text-[28px]' : 'text-2xl tracking-[0.12em] sm:text-4xl'}`}>
        {children}
      </h2>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
