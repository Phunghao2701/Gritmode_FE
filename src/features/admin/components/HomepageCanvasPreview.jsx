'use client';

import Image from 'next/image';

const sectionTitle = {
  hero_banner: 'Hero Banner',
  product_grid: 'NEW ARRIVALS',
  portrait_carousel: 'GRITMODE IN MOTION',
  editorial_grid: 'SHOP THE COLLECTION',
  image_text: 'IMAGE & TEXT',
  masonry_gallery: 'GRITMODE EDITORIAL',
};

function Picture({ src, alt = '', className = '' }) {
  return <div className={`relative overflow-hidden bg-neutral-200 ${className}`}>{src ? <Image src={src} alt={alt} fill unoptimized sizes="(max-width: 768px) 70vw, 30vw" className="object-cover" /> : null}</div>;
}

function SectionCard({ section, active, onSelect, mobile, collections = [] }) {
  const { type, content = {}, settings = {} } = section;
  const title = content.heading || sectionTitle[type] || section.name;
  const images = Array.isArray(content.images) ? content.images : [];
  const cards = Array.isArray(content.items) ? content.items : [];
  return (
    <button type="button" onClick={onSelect} className={`block w-full border-b-4 text-left transition ${active ? 'border-neutral-950 ring-2 ring-inset ring-neutral-950' : 'border-transparent'} ${section.is_active === false ? 'opacity-40' : ''}`}>
      {type === 'hero_banner' ? (
        <div className={`relative grid overflow-hidden bg-neutral-800 text-white ${mobile ? 'aspect-[3/4]' : 'aspect-[2.8/1]'}`} style={{ gridTemplateColumns: `repeat(${Math.min(Number(settings.image_count) || images.length || 1, mobile ? 1 : 4)}, minmax(0,1fr))` }}>
          {content.media_url && content.media_mode === 'video' ? <video src={content.media_url} muted autoPlay loop playsInline className="absolute inset-0 size-full object-cover" /> : null}
          {content.media_url && content.media_mode === 'gif' ? <Picture src={content.media_url} className="absolute inset-0" /> : null}
          {(!content.media_url || content.media_mode === 'images') ? (images.slice(0, mobile ? 1 : Number(settings.image_count) || 4).map((image, index) => <Picture key={image.src || index} src={image.src} alt={image.alt} className="h-full min-h-0" />)) : null}
          <div className="absolute inset-0 grid items-center p-3" style={{ backgroundColor: `rgba(0,0,0,${settings.overlay_opacity ?? 0.35})`, textAlign: settings.text_alignment || 'center', justifyItems: settings.text_alignment === 'left' ? 'start' : settings.text_alignment === 'right' ? 'end' : 'center' }}><span className="text-xs font-bold uppercase tracking-[0.18em] sm:text-base">{content.heading || 'NEW COLLECTION'}</span></div>
        </div>
      ) : null}
      {type === 'product_grid' ? <div className="bg-white p-2">{settings.show_heading !== false ? <p className="mb-2 text-[10px] font-bold uppercase">{title}</p> : null}<div className={`grid gap-1 ${mobile ? 'grid-cols-2' : 'grid-cols-4'}`}>{Array.from({ length: mobile ? 2 : 4 }, (_, index) => <div key={index}><div className="aspect-[4/5] bg-neutral-200" /><div className="mt-1 h-1 w-4/5 bg-neutral-300" /><div className="mt-1 h-1 w-2/5 bg-neutral-400" /></div>)}</div></div> : null}
      {type === 'portrait_carousel' ? <div className="bg-[#080808] p-2 text-white">{settings.show_heading !== false ? <><p className="text-[10px] font-bold uppercase">{title}</p>{content.subheading ? <p className="mb-2 text-[7px] uppercase tracking-wide text-neutral-400">{content.subheading}</p> : null}</> : null}<div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${mobile ? 1 : settings.desktop_columns || 4},minmax(0,1fr))` }}>{images.slice(0, mobile ? 1 : settings.desktop_columns || 4).map((image, index) => <Picture key={image.src || index} src={image.src} alt={image.alt} className="aspect-[2/3]" />)}{images.length === 0 ? Array.from({ length: mobile ? 1 : settings.desktop_columns || 4 }, (_, index) => <div key={index} className="aspect-[2/3] bg-neutral-500" />) : null}</div></div> : null}
      {type === 'editorial_grid' ? <div className="bg-white p-2"><p className="mb-2 text-[10px] font-bold uppercase">{settings.show_heading === false ? '' : title}</p><div className="grid grid-cols-2 gap-1">{cards.slice(0, 2).map((item, index) => { const collection = collections.find((candidate) => String(candidate.collection_id || candidate.id) === String(item.collection_id)); const imageSrc = item.collection_id ? collection?.image_collection : item.src; const itemTitle = item.collection_id ? collection?.name_collection : item.title; return <div key={item.collection_id || index}><Picture src={imageSrc} alt={itemTitle || item.alt} className={settings.aspect_ratio === '4:5' ? 'aspect-[4/5]' : 'aspect-[16/9]'} />{itemTitle ? <p className="mt-1 text-[8px] uppercase">{itemTitle}</p> : null}</div>; })}{cards.length === 0 ? <p className="col-span-2 py-4 text-center text-[8px] text-neutral-500">Chưa chọn collection</p> : null}</div></div> : null}
      {type === 'image_text' ? <div className="grid grid-cols-2 items-center gap-2 bg-white p-2"><Picture src={content.image?.src} alt={content.image?.alt} className="aspect-[4/5]" /><div><p className="text-[9px] font-bold uppercase">{title || 'BRAND STORY'}</p><div className="mt-2 h-1 w-full bg-neutral-200" /><div className="mt-1 h-1 w-4/5 bg-neutral-200" /></div></div> : null}
      {type === 'masonry_gallery' ? <div className="bg-white p-2"><p className="mb-2 text-[10px] font-bold uppercase">{settings.show_heading === false ? '' : title}</p><div className={settings.layout === 'editorial_collage' ? 'grid grid-cols-2 gap-1 lg:aspect-[2.8/1] lg:grid-cols-4 lg:grid-rows-2' : 'grid grid-cols-2 gap-1'}>{(settings.layout === 'editorial_collage' ? Array.from({ length: 6 }, (_, index) => images.find((image) => image.slot_index === index) || (images.some((image) => Number.isInteger(image.slot_index)) ? {} : images[index] || {})) : images.slice(0, 4)).map((image, index) => <Picture key={image.src || index} src={image.src} alt={image.alt} className={settings.layout === 'editorial_collage' ? `aspect-[4/5] lg:aspect-auto ${index === 0 ? 'lg:col-start-1 lg:row-span-2 lg:row-start-1' : ''}${index === 5 ? ' lg:col-start-4 lg:row-span-2 lg:row-start-1' : ''}` : 'aspect-[2/3]'} />)}</div></div> : null}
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
    <div className={`mx-auto overflow-hidden border border-neutral-300 bg-white shadow-sm transition-all ${mobile ? 'max-w-[390px]' : 'w-full'}`}>
      <div className="h-2 bg-neutral-100 text-center text-[6px] font-bold uppercase tracking-widest text-neutral-500">Designed for Vietnamese street culture</div>
      <div className="py-2 text-center text-sm font-bold">GRITMODE®</div>
      {ordered.map((section) => <SectionCard key={section.type} section={section} collections={collections} mobile={mobile} active={section.type === selectedType} onSelect={() => onSelectSection(section.type)} />)}
      <div className="bg-neutral-950 px-3 py-3 text-center text-white"><p className="text-[10px] font-bold uppercase">GRITMODE® SQUAD</p><p className="mt-1 text-[7px]">JOIN THE CULTURE</p><div className="mx-auto mt-2 h-2 w-4/5 border border-neutral-500" /></div>
      <div className="grid grid-cols-4 gap-2 bg-white p-3">{Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-1"><div className="h-1 w-4/5 bg-neutral-800" /><div className="h-1 w-full bg-neutral-300" /><div className="h-1 w-3/4 bg-neutral-300" /></div>)}</div>
    </div>
  );
}
