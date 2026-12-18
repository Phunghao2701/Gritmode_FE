'use client';

import Image from 'next/image';

const sectionTitle = {
  hero_banner: 'Hero Banner',
  product_grid: 'NEW ARRIVALS',
  portrait_carousel: 'GRITMODE IN MOTION',
  editorial_grid: 'SHOP THE COLLECTION',
  image_text: 'FULL-WIDTH CAMPAIGN',
  masonry_gallery: 'FREE-FORM EDITORIAL',
};

function Picture({ src, alt = '', className = '', style }) {
  return <div className={`relative overflow-hidden bg-neutral-200 ${className}`} style={style}>{src ? <Image src={src} alt={alt} fill unoptimized sizes="(max-width: 768px) 70vw, 30vw" className="object-cover" /> : null}</div>;
}

function SectionCard({ section, active, onSelect, device, collections = [] }) {
  const mobile = device === 'mobile';
  const tablet = device === 'tablet';
  const { type, content = {}, settings = {} } = section;
  const title = content.heading || sectionTitle[type] || section.name;
  const images = Array.isArray(content.images) ? content.images : [];
  const cards = Array.isArray(content.items) ? content.items : [];
  return (
    <button type="button" onClick={onSelect} className={`block w-full border-b-4 text-left transition ${active ? 'border-neutral-950 ring-2 ring-inset ring-neutral-950' : 'border-transparent'} ${section.is_active === false ? 'opacity-40' : ''}`}>
      {type === 'hero_banner' ? (
        <div className={`relative grid overflow-hidden bg-neutral-800 text-white ${mobile ? 'aspect-[3/4]' : tablet ? 'aspect-[4/3]' : 'aspect-[16/9]'}`} style={{ gridTemplateColumns: `repeat(${Math.min(Number(settings.image_count) || images.length || 1, mobile ? 1 : 4)}, minmax(0,1fr))` }}>
          {content.media_url && content.media_mode === 'video' ? <video src={content.media_url} muted autoPlay loop playsInline className="absolute inset-0 size-full object-cover" /> : null}
          {content.media_url && content.media_mode === 'gif' ? <Picture src={content.media_url} className="absolute inset-0" /> : null}
          {(!content.media_url || content.media_mode === 'images') ? (images.slice(0, mobile ? 1 : Number(settings.image_count) || 4).map((image, index) => <Picture key={image.src || index} src={image.src} alt={image.alt} className="h-full min-h-0" />)) : null}
          <div className="absolute inset-0 grid content-center items-center gap-2 p-3" style={{ backgroundColor: `rgba(0,0,0,${settings.overlay_opacity ?? 0.35})`, textAlign: settings.text_alignment || 'left', justifyItems: settings.text_alignment === 'right' ? 'end' : settings.text_alignment === 'center' ? 'center' : 'start' }}><span className="text-xs font-bold uppercase tracking-[0.18em] sm:text-base">{content.heading || 'NEW COLLECTION'}</span><span className="bg-white px-3 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-black sm:px-4 sm:py-2 sm:text-[10px]">{content.cta_label || 'KHÁM PHÁ NGAY'}</span></div>
        </div>
      ) : null}
      {type === 'product_grid' ? <div className="bg-white p-2">{settings.show_heading !== false ? <p className="mb-2 text-[10px] font-bold uppercase">{title}</p> : null}<div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${mobile ? 2 : tablet ? 3 : 4}, minmax(0,1fr))` }}>{Array.from({ length: mobile ? 2 : tablet ? 3 : 4 }, (_, index) => <div key={index}><div className="aspect-[4/5] bg-neutral-200" /><div className="mt-1 h-1 w-4/5 bg-neutral-300" /><div className="mt-1 h-1 w-2/5 bg-neutral-400" /></div>)}</div></div> : null}
      {type === 'portrait_carousel' ? <div className="bg-[#080808] p-2 text-white">{settings.show_heading !== false ? <><p className="text-[10px] font-bold uppercase">{title}</p>{content.subheading ? <p className="mb-2 text-[7px] uppercase tracking-wide text-neutral-400">{content.subheading}</p> : null}</> : null}<div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${mobile ? 1 : tablet ? 3 : settings.desktop_columns || 4},minmax(0,1fr))` }}>{images.slice(0, mobile ? 1 : tablet ? 3 : settings.desktop_columns || 4).map((image, index) => <Picture key={image.src || index} src={image.src} alt={image.alt} className="aspect-[2/3]" />)}{images.length === 0 ? Array.from({ length: mobile ? 1 : tablet ? 3 : settings.desktop_columns || 4 }, (_, index) => <div key={index} className="aspect-[2/3] bg-neutral-500" />) : null}</div></div> : null}
      {type === 'editorial_grid' ? <div className="bg-white p-2"><p className="mb-2 text-[10px] font-bold uppercase">{settings.show_heading === false ? '' : title}</p><div className="grid grid-cols-2 gap-1">{cards.slice(0, 2).map((item, index) => { const collection = collections.find((candidate) => String(candidate.collection_id || candidate.id) === String(item.collection_id)); const imageSrc = item.collection_id ? collection?.image_collection : item.src; const itemTitle = item.collection_id ? collection?.name_collection : item.title; return <div key={item.collection_id || index}><Picture src={imageSrc} alt={itemTitle || item.alt} className={mobile ? 'aspect-[4/5]' : 'aspect-[16/9]'} />{itemTitle ? <p className="mt-1 text-[8px] uppercase">{itemTitle}</p> : null}</div>; })}{cards.length === 0 ? <p className="col-span-2 py-4 text-center text-[8px] text-neutral-500">Chưa chọn collection</p> : null}</div></div> : null}
      {type === 'image_text' ? <div className="relative overflow-hidden bg-neutral-200" style={{ aspectRatio: mobile ? '4 / 5' : tablet ? '4 / 3' : '3 / 2' }}>
        <Picture src={content.image?.src} alt={content.image?.alt} className="absolute inset-0" />
        {content.href ? <span className="absolute bottom-2 left-2 bg-white px-3 py-2 text-[7px] font-semibold uppercase text-black sm:bottom-4 sm:left-4 sm:text-[10px]">{content.cta_label || 'SHOP COLLECTION'}</span> : null}
      </div> : null}
      {type === 'masonry_gallery' ? <div className="space-y-2 bg-white p-2 sm:space-y-3 sm:p-3">
        {settings.show_heading !== false ? <p className="text-[10px] font-bold uppercase">{title}</p> : null}
        {(Array.isArray(content.rows) && content.rows.length ? content.rows : images.length ? [{ id: 'legacy-row', images }] : []).map((row, rowIndex) => {
          const rowImages = (row.images || []).filter((image) => image?.src);
          if (!rowImages.length) return null;
          const layout = mobile ? 'mobile' : tablet ? 'tablet' : 'desktop';
          const isPortraitPairPreset = rowIndex === 1 && (row.layout?.preset || 'portrait_pair') === 'portrait_pair';
          return <div key={row.id || rowIndex} className={`homepage-freeform-row grid min-w-0 items-end gap-1.5 sm:gap-2 ${isPortraitPairPreset ? 'homepage-freeform-row-portrait-pair' : ''}`} style={{ gridTemplateColumns: isPortraitPairPreset ? mobile ? 'minmax(0,1fr)' : 'minmax(0,52%) minmax(0,36%)' : mobile ? 'minmax(0,1fr)' : rowImages.map((image, index) => `${Number(image.layout?.[layout]?.width || (rowImages.length === 2 ? (index === 0 ? (tablet ? 40 : 39) : (tablet ? 60 : 61)) : 100))}fr`).join(' '), gap: isPortraitPairPreset ? mobile ? '16px' : tablet ? '24px' : '32px' : undefined, justifyContent: isPortraitPairPreset ? 'center' : undefined, alignItems: isPortraitPairPreset && mobile ? 'start' : undefined }}>
            {rowImages.map((image, index) => {
              const desktopRatio = String(image.layout?.desktop?.aspectRatio || (rowImages.length === 2 ? (index === 0 ? '3:5' : '3:2') : '4:5')).replace(':', ' / ');
              const tabletRatio = String(image.layout?.tablet?.aspectRatio || (rowImages.length === 2 ? (index === 0 ? '3:5' : '3:2') : '4:5')).replace(':', ' / ');
              const mobileRatio = String(image.layout?.mobile?.aspectRatio || '4:5').replace(':', ' / ');
              const aspectRatio = mobile ? mobileRatio : tablet ? tabletRatio : desktopRatio;
              return <div key={image.id || `${image.src}-${index}`} className="homepage-freeform-image relative min-w-0 overflow-hidden bg-neutral-200" style={{ aspectRatio: isPortraitPairPreset ? '2 / 3' : aspectRatio }}>
                <Picture src={image.src} alt={image.alt} className="absolute inset-0" />
                {image.cta?.enabled && image.cta.href ? <span className="absolute bottom-1.5 left-1.5 bg-white px-2 py-1 text-[6px] font-semibold uppercase text-black sm:bottom-2 sm:left-2 sm:px-3 sm:py-2 sm:text-[8px]">{image.cta.label || 'KHÁM PHÁ NGAY'}</span> : null}
              </div>;
            })}
          </div>;
        })}
      </div> : null}
    </button>
  );
}

export default function HomepageCanvasPreview({ sections, collections = [], selectedType, previewDevice, draftSection, onSelectSection }) {
  const mobile = previewDevice === 'mobile';
  const sectionsByType = new Map();
  for (const section of sections) {
    if (!sectionsByType.has(section.type)) sectionsByType.set(section.type, section);
  }
  if (draftSection?.type) sectionsByType.set(draftSection.type, draftSection);
  const ordered = [...sectionsByType.values()].sort((a, b) => Number(a.position || 0) - Number(b.position || 0));

  return (
    <div className={`mx-auto overflow-hidden border border-neutral-300 bg-white shadow-sm transition-all ${mobile ? 'max-w-[390px]' : previewDevice === 'tablet' ? 'max-w-[768px]' : 'w-full'}`}>
      <div className="h-2 bg-neutral-100 text-center text-[6px] font-bold uppercase tracking-widest text-neutral-500">Designed for Vietnamese street culture</div>
      <div className="py-2 text-center text-sm font-bold">GRITMODE®</div>
      {ordered.map((section) => <SectionCard key={section.type} section={section} collections={collections} device={previewDevice} active={section.type === selectedType} onSelect={() => onSelectSection(section.type)} />)}
      <div className="bg-neutral-950 px-3 py-3 text-center text-white"><p className="text-[10px] font-bold uppercase">GRITMODE® SQUAD</p><p className="mt-1 text-[7px]">JOIN THE CULTURE</p><div className="mx-auto mt-2 h-2 w-4/5 border border-neutral-500" /></div>
      <div className="grid grid-cols-4 gap-2 bg-white p-3">{Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-1"><div className="h-1 w-4/5 bg-neutral-800" /><div className="h-1 w-full bg-neutral-300" /><div className="h-1 w-3/4 bg-neutral-300" /></div>)}</div>
    </div>
  );
}
