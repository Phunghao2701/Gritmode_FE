'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { useSaveHomepageSections } from '../hooks/useHomepageSections';
import { uploadBannerImageApi } from '../apis/adminBannerApi';
import { useCategories } from '../../categories/hooks/useCategory';
import { useCollections } from '../../collections/hooks/useCollection';

const MAX_IMAGES = 20;
const TYPES = {
  editorial_grid: { name: 'Shop The Collection', heading: 'SHOP THE COLLECTION', description: 'Hai ảnh campaign dẫn khách đến danh mục hoặc bộ sưu tập.' },
  image_text: { name: 'Image & Text', heading: 'Câu chuyện thương hiệu', description: 'Một ảnh kết hợp nội dung giới thiệu và liên kết.' },
  masonry_gallery: { name: 'Visual Diary', heading: 'GRITMODE VISUAL DIARY', description: 'Album ảnh nhiều tỷ lệ, tự co theo thiết bị.' },
  product_grid: { name: 'New Arrivals', heading: 'NEW ARRIVALS', description: 'Sản phẩm tự lấy theo thứ tự mới nhất hoặc bộ sưu tập.' },
};
const ratioOptions = ['16:9', '4:5', '2:3'];

const cleanSection = (section) => {
  const content = { ...section.content };
  if (typeof content.href === 'string' && !content.href.trim()) delete content.href;
  if (content.image && !content.image.src) delete content.image;
  if (Array.isArray(content.items)) content.items = content.items.filter((item) => item?.src);
  if (Array.isArray(content.images)) content.images = content.images.filter((image) => image?.src);
  for (const key of ['items', 'images']) {
    if (Array.isArray(content[key])) content[key] = content[key].map((item) => {
      const next = { ...item };
      if (typeof next.href === 'string' && !next.href.trim()) delete next.href;
      return next;
    });
  }
  return { ...section, content };
};

const getDefaultSection = (type) => ({
  type,
  name: TYPES[type].name,
  position: 0,
  is_active: true,
  settings: type === 'product_grid'
    ? { desktop_columns: 4, mobile_columns: 2, gap: 16, limit: 8, sort: 'newest', show_heading: true }
    : type === 'editorial_grid'
      ? { desktop_columns: 2, mobile_columns: 2, gap: 24, aspect_ratio: '16:9', show_heading: true }
      : type === 'masonry_gallery'
        ? { desktop_columns: 4, mobile_columns: 2, gap: 8, show_heading: true }
        : { image_position: 'left', background: '#ffffff' },
  content: type === 'editorial_grid'
    ? { heading: 'SHOP THE COLLECTION', items: [{ src: '', title: 'BABYTEE', cta_label: 'SHOP COLLECTION' }, { src: '', title: 'BOXY T-SHIRT', cta_label: 'SHOP COLLECTION' }] }
    : type === 'image_text'
      ? { heading: '', description: '', image: { src: '', alt: '' }, cta_label: 'KHÁM PHÁ NGAY' }
      : type === 'masonry_gallery'
        ? { heading: 'GRITMODE VISUAL DIARY', images: [] }
        : { heading: 'NEW ARRIVALS', description: '' },
});

function Field({ label, value, onChange, ...props }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium text-neutral-800">
      {label}
      <input {...props} value={value ?? ''} onChange={(event) => onChange(event.target.value)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-neutral-400" />
    </label>
  );
}

function ImagePicker({ image, index, onUpload, onRemove, uploading, portrait = false }) {
  return (
    <div className={`relative overflow-hidden border border-neutral-200 bg-neutral-100 ${portrait ? 'aspect-[2/3] w-36' : 'aspect-[4/5] w-full'}`}>
      {image?.src ? <Image src={image.src} alt={image.alt || `Ảnh ${index + 1}`} fill unoptimized className="object-cover" /> : <div className="absolute inset-0 grid place-items-center text-xs text-neutral-500">Chưa có ảnh</div>}
      <div className="absolute inset-x-0 bottom-0 flex justify-center gap-2 bg-black/65 p-2">
        <button type="button" onClick={onUpload} disabled={uploading} className="text-xs font-medium text-white">{image?.src ? 'Thay ảnh' : 'Thêm ảnh'}</button>
        {image?.src ? <button type="button" onClick={onRemove} className="text-xs text-white/80">Xóa</button> : null}
      </div>
    </div>
  );
}

function SectionPreview({ section, type, device }) {
  const widthClass = device === 'mobile' ? 'mx-auto max-w-[390px]' : 'w-full';
  const content = section.content || {};
  const items = type === 'editorial_grid' ? (content.items || []).filter((item) => item.src).slice(0, 2) : [];
  const images = (content.images || []).filter((image) => image.src);
  return (
    <div className={`overflow-hidden border border-neutral-200 bg-white text-neutral-950 ${widthClass}`}>
      {type === 'product_grid' ? <div className="p-4 sm:p-6">
        {section.settings.show_heading !== false ? <h3 className="mb-4 text-lg font-bold uppercase tracking-wide">{content.heading || 'NEW ARRIVALS'}</h3> : null}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{Array.from({ length: Math.min(section.settings.limit || 4, device === 'mobile' ? 4 : 8) }, (_, index) => <div key={index} className="space-y-2"><div className="aspect-[4/5] bg-neutral-100" /><div className="h-2 w-4/5 bg-neutral-200" /><div className="h-2 w-2/5 bg-neutral-300" /></div>)}</div>
      </div> : null}
      {type === 'editorial_grid' ? <div className="p-4 sm:p-6">
        {section.settings.show_heading !== false ? <h3 className="mb-4 text-lg font-bold uppercase tracking-wide">{content.heading || 'SHOP THE COLLECTION'}</h3> : null}
        <div className="grid grid-cols-2 gap-2 sm:gap-4">{(items.length ? items : [{ title: 'BABYTEE' }, { title: 'BOXY T-SHIRT' }]).map((item, index) => <div key={index} className="min-w-0"><div className="relative aspect-[4/5] overflow-hidden bg-neutral-100 lg:aspect-video">{item.src ? <Image src={item.src} alt={item.alt || item.title || ''} fill unoptimized className="object-cover" /> : null}</div><p className="mt-2 truncate text-xs font-semibold uppercase">{item.title || 'COLLECTION'}</p><p className="mt-1 text-[10px] uppercase text-neutral-500">{item.cta_label || 'SHOP COLLECTION'}</p></div>)}</div>
      </div> : null}
      {type === 'image_text' ? <div className={`grid items-center gap-4 p-4 sm:grid-cols-2 sm:p-6 ${section.settings.image_position === 'right' ? 'sm:[&>div:first-child]:order-2' : ''}`}>
        <div className="relative aspect-[4/5] bg-neutral-100">{content.image?.src ? <Image src={content.image.src} alt={content.image.alt || ''} fill unoptimized className="object-cover" /> : null}</div><div><h3 className="text-lg font-bold uppercase">{content.heading || 'Câu chuyện thương hiệu'}</h3><p className="mt-2 line-clamp-4 text-xs leading-5 text-neutral-600">{content.description || 'Nội dung giới thiệu sẽ hiển thị ở đây.'}</p>{content.href ? <span className="mt-3 inline-block border-b border-black pb-1 text-[10px] uppercase">{content.cta_label || 'KHÁM PHÁ NGAY'}</span> : null}</div>
      </div> : null}
      {type === 'masonry_gallery' ? <div className="p-4 sm:p-6">{section.settings.show_heading !== false ? <h3 className="mb-4 text-lg font-bold uppercase tracking-wide">{content.heading || 'GRITMODE VISUAL DIARY'}</h3> : null}<div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{images.map((image, index) => <div key={index} className="relative aspect-[2/3] overflow-hidden bg-neutral-100">{image.src ? <Image src={image.src} alt={image.alt || ''} fill unoptimized className="object-cover" /> : null}</div>)}</div>{images.length === 0 ? <div className="h-28 bg-neutral-100" /> : null}</div> : null}
    </div>
  );
}

export default function AdminHomepageSectionEditor({ type, sections, initialSection, onSave, onDraftChange, activeSettingsTab = 'content', showPreview = true }) {
  const fileInputRef = useRef(null);
  const targetRef = useRef(null);
  const saveMutation = useSaveHomepageSections();
  const { categories } = useCategories({ enabled: type === 'product_grid' });
  const { collections } = useCollections({ enabled: type === 'product_grid' });
  const [section, setSection] = useState(() => initialSection || sections.find((item) => item.type === type) || { ...getDefaultSection(type), position: sections.length });
  const [uploading, setUploading] = useState(false);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const definition = TYPES[type];

  useEffect(() => {
    setSection(initialSection || sections.find((item) => item.type === type) || { ...getDefaultSection(type), position: sections.length });
  }, [initialSection, sections, type]);

  useEffect(() => { onDraftChange?.(section); }, [section, onDraftChange]);

  const updateSettings = (key, value) => setSection((current) => ({ ...current, settings: { ...current.settings, [key]: value } }));
  const updateContent = (key, value) => setSection((current) => ({ ...current, content: { ...current.content, [key]: value } }));

  const selectImage = (index, field = 'images') => {
    targetRef.current = { index, field };
    fileInputRef.current?.click();
  };

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    const target = targetRef.current;
    if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)) {
      window.alert('Chỉ nhận ảnh JPEG, PNG hoặc WebP tối đa 10MB mỗi ảnh.');
      return;
    }
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const result = await uploadBannerImageApi(file, 'lookbook');
        uploaded.push({ src: result.url, alt: file.name.replace(/\.[^.]+$/, '') });
      }
      setSection((current) => {
        if (target.field === 'image') return { ...current, content: { ...current.content, image: uploaded[0] } };
        const images = [...(current.content[target.field] || [])];
        if (target.index === null) images.push(...uploaded);
        else images[target.index] = { ...images[target.index], ...uploaded[0] };
        return { ...current, content: { ...current.content, [target.field]: images } };
      });
    } catch (error) {
      window.alert(error.response?.data?.message || error.message || 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const next = [...sections.filter((item) => item.type !== type), cleanSection(section)]
      .sort((a, b) => Number(a.position || 0) - Number(b.position || 0))
      .map((item, position) => ({ ...item, position }));
    try { await saveMutation.mutateAsync(next); onSave?.(section); } catch { /* shared mutation reports the API error */ }
  };

  const updateCard = (index, key, value) => setSection((current) => {
    const items = [...(current.content.items || [])];
    items[index] = { ...items[index], [key]: value };
    return { ...current, content: { ...current.content, items } };
  });
  const updateImage = (index, key, value) => setSection((current) => ({
    ...current,
    content: { ...current.content, images: (current.content.images || []).map((image, imageIndex) => imageIndex === index ? { ...image, [key]: value } : image) },
  }));

  return (
    <section className="space-y-6 rounded-2xl border border-[#e7e3dd] bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#eeeae4] pb-5">
        <div>
          <p className="text-sm text-neutral-500">Quản lý section trang chủ</p>
          <h2 className="mt-1 text-2xl font-semibold text-neutral-950">{definition.name}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-neutral-600">{definition.description}</p>
        </div>
        <Button type="button" variant={section.is_active ? 'default' : 'outline'} onClick={() => setSection((current) => ({ ...current, is_active: !current.is_active }))}>
          {section.is_active ? 'Đang hiển thị' : 'Đang ẩn'}
        </Button>
      </div>

      <input ref={fileInputRef} hidden type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleFiles} />
      <div className="grid gap-6">
        <div className="space-y-5">
          {activeSettingsTab === 'content' && type !== 'image_text' ? <Field label="Tiêu đề section" value={section.content.heading} onChange={(value) => updateContent('heading', value)} maxLength={200} /> : null}
          {activeSettingsTab === 'content' && type === 'product_grid' ? <>
            <Field label="Mô tả ngắn" value={section.content.description} onChange={(value) => updateContent('description', value)} maxLength={1000} />
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-1.5 text-sm font-medium">Thứ tự sản phẩm<select value={section.settings.sort || 'newest'} onChange={(event) => updateSettings('sort', event.target.value)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm"><option value="newest">Mới nhất</option><option value="popular">Phổ biến</option><option value="price_asc">Giá thấp đến cao</option><option value="price_desc">Giá cao đến thấp</option></select></label>
              <label className="space-y-1.5 text-sm font-medium">Số sản phẩm<select value={section.settings.limit || 8} onChange={(event) => updateSettings('limit', Number(event.target.value))} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm">{[4, 6, 8, 10, 12, 16].map((number) => <option key={number} value={number}>{number} sản phẩm</option>)}</select></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">Lọc theo danh mục<select value={section.settings.category_id || ''} onChange={(event) => updateSettings('category_id', event.target.value ? Number(event.target.value) : undefined)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm"><option value="">Tất cả danh mục</option>{categories.map((item) => <option key={item.category_id || item.id} value={item.category_id || item.id}>{item.name_category || item.name}</option>)}</select></label>
              <label className="space-y-1.5 text-sm font-medium">Lọc theo bộ sưu tập<select value={section.settings.collection_id || ''} onChange={(event) => updateSettings('collection_id', event.target.value ? Number(event.target.value) : undefined)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm"><option value="">Tất cả bộ sưu tập</option>{collections.map((item) => <option key={item.collection_id || item.id} value={item.collection_id || item.id}>{item.name_collection || item.name}</option>)}</select></label>
            </div>
          </> : null}

          {activeSettingsTab === 'content' && type === 'editorial_grid' ? <div className="grid gap-4 md:grid-cols-2">{(section.content.items || []).slice(0, 2).map((item, index) => <div key={index} className="space-y-3 border border-neutral-200 p-3">
            <ImagePicker image={item} index={index} uploading={uploading} onUpload={() => selectImage(index, 'items')} onRemove={() => updateCard(index, 'src', '')} />
            <Field label="Tên bộ sưu tập" value={item.title} onChange={(value) => updateCard(index, 'title', value)} maxLength={200} />
            <Field label="Nhãn liên kết" value={item.cta_label} onChange={(value) => updateCard(index, 'cta_label', value)} maxLength={100} />
            <Field label="Đường dẫn" value={item.href} onChange={(value) => updateCard(index, 'href', value)} placeholder="/collections/babytee" />
          </div>)}</div> : null}

          {activeSettingsTab === 'content' && type === 'image_text' ? <>
            <Field label="Tiêu đề" value={section.content.heading} onChange={(value) => updateContent('heading', value)} maxLength={200} />
            <label className="block space-y-1.5 text-sm font-medium">Nội dung<textarea value={section.content.description || ''} onChange={(event) => updateContent('description', event.target.value)} maxLength={2000} rows={4} className="w-full rounded-md border border-neutral-200 px-3 py-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-neutral-400" /></label>
            <ImagePicker image={section.content.image} index={0} uploading={uploading} onUpload={() => selectImage(0, 'image')} onRemove={() => updateContent('image', { src: '', alt: '' })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nhãn nút" value={section.content.cta_label} onChange={(value) => updateContent('cta_label', value)} maxLength={100} />
            </div>
            <Field label="Đường dẫn nút" value={section.content.href} onChange={(value) => updateContent('href', value)} placeholder="/collections/signature" />
          </> : null}

          {activeSettingsTab === 'content' && type === 'masonry_gallery' ? <>
            <div className="grid gap-4 sm:grid-cols-2">
            </div>
            <div className="flex flex-wrap gap-3">{(section.content.images || []).map((image, index) => <ImagePicker key={`${image.src}-${index}`} image={image} index={index} portrait={index % 2 === 1} uploading={uploading} onUpload={() => selectImage(index)} onRemove={() => updateContent('images', section.content.images.filter((_, itemIndex) => itemIndex !== index))} />)}
              {(section.content.images || []).length < MAX_IMAGES ? <button type="button" onClick={() => selectImage(null)} className="flex aspect-[2/3] w-36 items-center justify-center border border-dashed border-neutral-300 text-sm text-neutral-600">+ Thêm ảnh</button> : null}</div>
          </> : null}

          {activeSettingsTab === 'layout' && type === 'editorial_grid' ? <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium">Tỷ lệ ảnh desktop<select value={section.settings.aspect_ratio || '16:9'} onChange={(event) => updateSettings('aspect_ratio', event.target.value)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm">{ratioOptions.map((ratio) => <option key={ratio}>{ratio}</option>)}</select></label>
          </div> : null}
          {activeSettingsTab === 'layout' && type === 'product_grid' ? <label className="block max-w-sm space-y-1.5 text-sm font-medium">Cột sản phẩm desktop<select value={section.settings.desktop_columns || 4} onChange={(event) => updateSettings('desktop_columns', Number(event.target.value))} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm">{[2, 3, 4].map((n) => <option key={n} value={n}>{n} cột</option>)}</select></label> : null}
          {activeSettingsTab === 'layout' && type === 'image_text' ? <label className="block max-w-sm space-y-1.5 text-sm font-medium">Vị trí ảnh<select value={section.settings.image_position || 'left'} onChange={(event) => updateSettings('image_position', event.target.value)} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm">{[['left', 'Trái'], ['right', 'Phải'], ['top', 'Trên'], ['bottom', 'Dưới']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label> : null}
          {activeSettingsTab === 'layout' && type === 'masonry_gallery' ? <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-1.5 text-sm font-medium">Ảnh mỗi hàng · máy tính<select value={section.settings.desktop_columns || 4} onChange={(event) => updateSettings('desktop_columns', Number(event.target.value))} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm">{[2, 3, 4].map((n) => <option key={n} value={n}>{n} ảnh</option>)}</select></label><label className="space-y-1.5 text-sm font-medium">Ảnh mỗi hàng · điện thoại<select value={section.settings.mobile_columns || 2} onChange={(event) => updateSettings('mobile_columns', Number(event.target.value))} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm">{[1, 2].map((n) => <option key={n} value={n}>{n} ảnh</option>)}</select></label></div> : null}
          {activeSettingsTab === 'style' ? <div className="space-y-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={section.settings.show_heading !== false} onChange={(event) => updateSettings('show_heading', event.target.checked)} className="size-4 accent-black" />Hiển thị tiêu đề section</label></div> : null}
          {activeSettingsTab === 'advanced' ? <div className="space-y-4"><Field label="Tên section trong Admin" value={section.name} onChange={(value) => setSection((current) => ({ ...current, name: value }))} maxLength={200} /><Field label="Vị trí trong Homepage" type="number" min="0" value={section.position} onChange={(value) => setSection((current) => ({ ...current, position: Number(value) }))} /><p className="text-xs leading-5 text-neutral-500">Thứ tự cũng có thể thay đổi bằng nút lên/xuống ở danh sách Sections.</p>
            {type === 'editorial_grid' ? (section.content.items || []).map((item, index) => <div key={index} className="grid gap-3 rounded-lg border border-neutral-200 p-3 sm:grid-cols-2"><Field label={`Ảnh ${index + 1} · Alt`} value={item.alt} onChange={(value) => updateCard(index, 'alt', value)} maxLength={300} /><Field label="Đường dẫn" value={item.href} onChange={(value) => updateCard(index, 'href', value)} placeholder="/collections/babytee" /></div>) : null}
            {type === 'image_text' ? <><Field label="Alt ảnh" value={section.content.image?.alt} onChange={(value) => updateContent('image', { ...section.content.image, alt: value })} maxLength={300} /><Field label="Đường dẫn" value={section.content.href} onChange={(value) => updateContent('href', value)} placeholder="/collections/signature" /></> : null}
            {type === 'masonry_gallery' ? (section.content.images || []).map((image, index) => <Field key={`${image.src}-${index}`} label={`Ảnh ${index + 1} · Alt`} value={image.alt} onChange={(value) => updateImage(index, 'alt', value)} maxLength={300} />) : null}
          </div> : null}
        </div>
      </div>

      <div className="flex justify-end border-t border-neutral-200 pt-5"><Button type="button" onClick={save} disabled={uploading || saveMutation.isPending}>{saveMutation.isPending ? 'Đang lưu…' : 'Lưu và cập nhật trang chủ'}</Button></div>
      {showPreview ? <div className="space-y-3 border-t border-neutral-200 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Xem thử trên trang chủ</h3><p className="text-xs text-neutral-500">Preview thay đổi ngay khi bạn chỉnh nội dung.</p></div><div className="flex gap-2"><Button type="button" size="sm" variant={previewDevice === 'desktop' ? 'default' : 'outline'} onClick={() => setPreviewDevice('desktop')}>Máy tính</Button><Button type="button" size="sm" variant={previewDevice === 'mobile' ? 'default' : 'outline'} onClick={() => setPreviewDevice('mobile')}>Điện thoại</Button></div></div>
        <SectionPreview section={section} type={type} device={previewDevice} />
      </div> : null}
    </section>
  );
}
