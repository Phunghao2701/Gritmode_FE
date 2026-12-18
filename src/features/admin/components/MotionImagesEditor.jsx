'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { Crop, GripVertical, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSaveHomepageSections } from '../hooks/useHomepageSections';
import { uploadBannerImageApi } from '../apis/adminBannerApi';

const MOTION_TYPE = 'portrait_carousel';
const MAX_MOTION_IMAGES = 20;
const ImageCropModal = dynamic(() => import('../../../shared/components/media/ImageCropModal'), {
  ssr: false,
  loading: () => null,
});

const getMotionSection = (sections = []) => sections.find((section) => section.type === MOTION_TYPE);
const getMotionImages = (section) => Array.isArray(section?.content?.images)
  ? section.content.images.flatMap((image, index) => {
    const src = typeof image === 'string' ? image : image?.src;
    return src ? [{
      id: image?.id || `motion-${index}`,
      src,
      source: image?.source || src,
      alt: image?.alt || '',
      ...(image?.media_asset_id ? { media_asset_id: image.media_asset_id } : {}),
    }] : [];
  })
  : [];

export default function MotionImagesEditor({ sections = [], initialSection, isLoading = false, onDraftChange, activeSettingsTab = 'content', showPreview = true }) {
  const fileInputRef = useRef(null);
  const replaceIndexRef = useRef(null);
  const saveMutation = useSaveHomepageSections();
  const [section] = useState(() => initialSection || getMotionSection(sections));
  const [images, setImages] = useState(() => getMotionImages(section));
  const [isActive, setIsActive] = useState(() => section?.is_active !== false);
  const [settings, setSettings] = useState(() => ({
    desktop_columns: section?.settings?.desktop_columns ?? 4,
    mobile_columns: section?.settings?.mobile_columns ?? 1.5,
    show_heading: section?.settings?.show_heading !== false,
  }));
  const [heading, setHeading] = useState(() => section?.content?.heading || 'GRITMODE IN MOTION');
  const [subheading, setSubheading] = useState(() => section?.content?.subheading || '');
  const [uploading, setUploading] = useState(false);
  const [cropEditor, setCropEditor] = useState(null);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [draggingIndex, setDraggingIndex] = useState(null);
  const draggedIndexRef = useRef(null);

  useEffect(() => {
    if (isLoading) return;
    onDraftChange?.({
      ...(section || {}),
      type: MOTION_TYPE,
      is_active: isActive,
      settings: { ...(section?.settings || {}), ...settings },
      content: { ...(section?.content || {}), heading, subheading, images: images.map((image) => ({ ...image })) },
    });
  }, [heading, images, isActive, isLoading, onDraftChange, section, settings, subheading]);

  const handleUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    const replacingIndex = replaceIndexRef.current;
    replaceIndexRef.current = null;
    if (replacingIndex !== null && files.length !== 1) {
      window.alert('Chọn một ảnh để thay ảnh hiện tại.');
      return;
    }
    if (replacingIndex === null && images.length + files.length > MAX_MOTION_IMAGES) {
      window.alert(`GRITMODE IN MOTION hỗ trợ tối đa ${MAX_MOTION_IMAGES} ảnh.`);
      return;
    }
    if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)) {
      window.alert('Chỉ nhận ảnh JPEG, PNG hoặc WebP tối đa 10MB mỗi ảnh.');
      return;
    }

    setUploading(true);
    try {
      const uploadedImages = [];
      for (const file of files) {
        const uploaded = await uploadBannerImageApi(file, 'lookbook');
        uploadedImages.push({
          id: uploaded.media_asset_id || `${Date.now()}-${uploadedImages.length}`,
          src: uploaded.url,
          source: uploaded.cloudinary_source_url || uploaded.url,
          alt: file.name.replace(/\.[^.]+$/, ''),
          ...(uploaded.media_asset_id ? { media_asset_id: uploaded.media_asset_id } : {}),
        });
      }
      if (replacingIndex !== null) {
        setImages((current) => current.map((image, index) => (
          index === replacingIndex ? { ...uploadedImages[0], alt: image.alt } : image
        )));
      } else {
        setImages((current) => [...current, ...uploadedImages]);
      }
    } catch (error) {
      window.alert(error.response?.data?.message || error.message || 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  };

  const handleCropSave = async ({ file }) => {
    const targetId = cropEditor?.id;
    if (!targetId) return;
    setUploading(true);
    try {
      const uploaded = await uploadBannerImageApi(file, 'lookbook');
      setImages((current) => current.map((image) => image.id === targetId ? {
        ...image,
        src: uploaded.url,
        source: uploaded.cloudinary_source_url || uploaded.url,
        ...(uploaded.media_asset_id ? { media_asset_id: uploaded.media_asset_id } : {}),
      } : image));
      setCropEditor(null);
    } finally {
      setUploading(false);
    }
  };

  const moveImage = (fromIndex, toIndex) => {
    setImages((current) => {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= current.length || toIndex >= current.length || fromIndex === toIndex) return current;
      const reordered = [...current];
      const [moved] = reordered.splice(fromIndex, 1);
      reordered.splice(toIndex, 0, moved);
      return reordered;
    });
  };

  const beginImageDrag = (event, index) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggedIndexRef.current = index;
    setDraggingIndex(index);
  };

  const finishImageDrag = (event) => {
    const fromIndex = draggedIndexRef.current;
    if (fromIndex === null) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-motion-image-index]');
    const toIndex = Number(target?.getAttribute('data-motion-image-index'));
    if (Number.isInteger(toIndex)) moveImage(fromIndex, toIndex);
    draggedIndexRef.current = null;
    setDraggingIndex(null);
  };

  const cancelImageDrag = () => {
    draggedIndexRef.current = null;
    setDraggingIndex(null);
  };

  const saveImages = async () => {
    const currentSections = sections.filter((item) => item.type !== MOTION_TYPE);
    const motionSection = {
      ...(section || {}),
      type: MOTION_TYPE,
      name: section?.name || 'Gritmode In Motion',
      position: section?.position ?? currentSections.length,
      is_active: isActive,
      settings: {
        ...(section?.settings || {}),
        aspect_ratio: '2:3',
        ...settings,
      },
      content: {
        ...(section?.content || {}),
        heading: heading || 'GRITMODE IN MOTION',
        subheading,
        images: images.map((image) => ({ ...image })),
      },
    };
    const nextSections = [...currentSections, motionSection]
      .sort((a, b) => a.position - b.position)
      .map((item, position) => ({ ...item, position }));
    try {
      await saveMutation.mutateAsync(nextSections);
    } catch {
      // The shared mutation displays the server error.
    }
  };

  return (
    <section className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <p className="text-sm font-medium text-neutral-500">Nội dung trang chủ</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-950">GRITMODE IN MOTION</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">
            Quản lý bộ ảnh showcase độc lập với sản phẩm. Ảnh được hiển thị theo thứ tự bên dưới, tỉ lệ 2:3.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button type="button" variant={isActive ? 'default' : 'outline'} onClick={() => setIsActive((current) => !current)}>
            {isActive ? 'Đang hiển thị' : 'Đang ẩn'}
          </Button>
          <span className="rounded-full border border-neutral-200 px-3 py-1.5 text-sm text-neutral-600">
            {images.length}/{MAX_MOTION_IMAGES} ảnh
          </span>
        </div>
      </div>

      {isLoading ? <div className="h-40 animate-pulse rounded-xl bg-neutral-100" /> : (
        <>
          <input
            ref={fileInputRef}
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleUpload}
          />
          {activeSettingsTab === 'content' ? <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium">Heading<input value={heading} onChange={(event) => setHeading(event.target.value)} maxLength={200} className="h-10 w-full rounded-md border border-neutral-200 px-3 text-sm font-normal" /></label>
            <label className="space-y-1.5 text-sm font-medium">Subheading<input value={subheading} onChange={(event) => setSubheading(event.target.value)} maxLength={200} placeholder="STREET CULTURE / DAILY WEAR" className="h-10 w-full rounded-md border border-neutral-200 px-3 text-sm font-normal" /></label>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {images.map((image, index) => (
              <article key={`${image.id}-${index}`} data-motion-image-index={index} className={`min-w-0 transition ${draggingIndex === index ? 'opacity-60' : ''}`}>
                <div className="group relative aspect-[2/3] overflow-hidden bg-neutral-100">
                  <button type="button" aria-label={`Thay ảnh Motion ${index + 1}`} onClick={() => { replaceIndexRef.current = index; fileInputRef.current?.click(); }} className="absolute inset-0 size-full cursor-pointer">
                    <Image src={image.src} alt={image.alt || `Motion showcase ${index + 1}`} fill unoptimized className="object-cover" />
                  </button>
                  <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/70 px-2 py-1 text-xs font-medium text-white">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="absolute inset-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <Button type="button" variant="secondary" size="icon" className="absolute left-0 top-1/2 size-7 -translate-y-1/2 touch-none bg-white/95 text-black shadow-sm hover:bg-white" aria-label={`Kéo đổi vị trí ảnh ${index + 1}`} title="Cầm kéo để đổi vị trí" disabled={uploading} onPointerDown={(event) => beginImageDrag(event, index)} onPointerUp={finishImageDrag} onPointerCancel={cancelImageDrag} style={{ touchAction: 'none' }}>
                      <GripVertical className="size-4" />
                    </Button>
                    <div className="absolute bottom-0 right-0 flex gap-1">
                      <Button type="button" variant="secondary" size="icon" className="size-6 bg-white/95 text-black shadow-sm hover:bg-white" aria-label={`Crop ảnh Motion ${index + 1}`} title="Crop ảnh" disabled={uploading || draggingIndex !== null} onClick={() => setCropEditor({ id: image.id, source: image.source || image.src })}>
                        <Crop className="size-3.5" />
                      </Button>
                      <Button type="button" variant="destructive" size="icon" className="size-6 shadow-sm" aria-label={`Xóa ảnh Motion ${index + 1}`} title="Xóa ảnh" disabled={uploading || draggingIndex !== null} onClick={() => setImages((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
            {images.length < MAX_MOTION_IMAGES ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="flex aspect-[2/3] flex-col items-center justify-center gap-2 border border-dashed border-neutral-300 bg-neutral-50 text-sm font-medium text-neutral-700 transition hover:border-neutral-600 hover:bg-neutral-100 disabled:cursor-wait disabled:opacity-60"
              >
                <span className="text-3xl leading-none" aria-hidden="true">+</span>
                {uploading ? 'Đang tải ảnh…' : 'Thêm ảnh showcase'}
                <span className="px-3 text-center text-xs font-normal text-neutral-500">JPEG, PNG hoặc WebP · tối đa 10MB</span>
              </button>
            ) : null}
          </div></div> : null}
          {activeSettingsTab === 'layout' ? <div className="grid gap-3 rounded-lg border border-neutral-200 p-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium">Ảnh mỗi khung · máy tính<select value={settings.desktop_columns} onChange={(event) => setSettings((current) => ({ ...current, desktop_columns: Number(event.target.value) }))} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3"><option value={3}>3 ảnh</option><option value={4}>4 ảnh</option><option value={5}>5 ảnh</option></select></label>
            <label className="space-y-1.5 text-sm font-medium">Ảnh mỗi khung · điện thoại<select value={settings.mobile_columns} onChange={(event) => setSettings((current) => ({ ...current, mobile_columns: Number(event.target.value) }))} className="h-10 w-full rounded-md border border-neutral-200 bg-white px-3"><option value={1.5}>1,5 ảnh</option><option value={2}>2 ảnh</option></select></label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={settings.show_heading} onChange={(event) => setSettings((current) => ({ ...current, show_heading: event.target.checked }))} className="size-4 accent-black" />Hiển thị tiêu đề section</label>
          </div> : null}
          {activeSettingsTab === 'style' ? <div className="rounded-lg border border-neutral-200 p-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.show_heading} onChange={(event) => setSettings((current) => ({ ...current, show_heading: event.target.checked }))} className="size-4 accent-black" />Hiển thị tiêu đề section</label></div> : null}
          {activeSettingsTab === 'advanced' ? <div className="rounded-lg border border-neutral-200 p-4 text-sm leading-6 text-neutral-600">Cầm biểu tượng kéo trên ảnh để đổi thứ tự. Các nút Crop, Thay ảnh và Xóa nằm ngay trên từng ảnh. Ảnh dùng tỷ lệ 2:3, tối đa {MAX_MOTION_IMAGES} ảnh.</div> : null}
          {images.length === 0 ? <p className="text-sm text-neutral-500">Chưa có ảnh. Thêm ảnh để hiển thị phần showcase trên trang chủ.</p> : null}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-5">
            <p className="text-sm text-neutral-500">Lưu thay đổi sẽ cập nhật ảnh Motion lên trang chủ ngay.</p>
            <Button type="button" className="rounded-full px-5" onClick={saveImages} disabled={uploading || saveMutation.isPending || isLoading}>
              {saveMutation.isPending ? 'Đang lưu…' : 'Lưu ảnh Motion'}
            </Button>
          </div>
          {showPreview ? <div className="space-y-3 border-t border-neutral-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Xem thử trên trang chủ</h3><p className="text-xs text-neutral-500">Ảnh dọc 2:3, kéo ngang để xem tiếp.</p></div><div className="flex gap-2"><Button type="button" size="sm" variant={previewDevice === 'desktop' ? 'default' : 'outline'} onClick={() => setPreviewDevice('desktop')}>Máy tính</Button><Button type="button" size="sm" variant={previewDevice === 'mobile' ? 'default' : 'outline'} onClick={() => setPreviewDevice('mobile')}>Điện thoại</Button></div></div>
            <div className={`bg-[#080808] p-4 text-white ${previewDevice === 'mobile' ? 'mx-auto max-w-[390px]' : ''}`}>
              {settings.show_heading ? <div className="mb-3"><h3 className="text-sm font-bold uppercase tracking-wide">{heading || 'GRITMODE IN MOTION'}</h3>{subheading ? <p className="mt-1 text-[10px] uppercase tracking-wider text-neutral-400">{subheading}</p> : null}</div> : null}
              <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${previewDevice === 'mobile' ? 1 : settings.desktop_columns}, minmax(0, 1fr))` }}>
                {(images.length ? images.slice(0, previewDevice === 'mobile' ? 1 : settings.desktop_columns) : [null, null, null, null].slice(0, previewDevice === 'mobile' ? 1 : settings.desktop_columns)).map((image, index) => <div key={image?.id || index} className="relative aspect-[2/3] overflow-hidden bg-neutral-800">{image?.src ? <Image src={image.src} alt={image.alt || ''} fill unoptimized className="object-cover" /> : null}</div>)}
              </div>
            </div>
          </div> : null}
        </>
      )}
      {cropEditor ? (
        <ImageCropModal
          source={cropEditor.source}
          profile="lookbook"
          title="Crop ảnh Motion"
          saveLabel="Lưu ảnh đã crop"
          cancelLabel="Hủy"
          onCancel={() => setCropEditor(null)}
          onSave={handleCropSave}
        />
      ) : null}
    </section>
  );
}
