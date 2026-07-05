import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { GlowSlider } from '@/components/ui/glow-slider';
import { Loader } from '@/components/ui/loader';
import { useToast } from '@/hooks/use-toast';
import { toast } from '@/components/ui/use-toast';
import { ArrowLeft, Image as ImageIcon, Trash2, ChevronDown, Eye, EyeOff, Download } from 'lucide-react';
import { Rnd } from 'react-rnd';
import { toPng } from 'html-to-image';
import { Switch } from '@/components/ui/switch';

const FONTS = [
  { name: 'Inter (Modern)', value: 'Inter, sans-serif' },
  { name: 'Playfair Display (Elegant)', value: '"Playfair Display", serif' },
  { name: 'Cinzel (Classic)', value: '"Cinzel", serif' },
  { name: 'Dancing Script (Handwriting)', value: '"Dancing Script", cursive' },
  { name: 'Montserrat (Clean)', value: '"Montserrat", sans-serif' },
];

const isUuid = (id: string | undefined) => {
  if (!id) return false;
  const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return regex.test(id);
};

export default function CertificateConfig() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [resolvedEventId, setResolvedEventId] = useState<string | null>(null);
  const [isInvalidId, setIsInvalidId] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloadingPreview, setIsDownloadingPreview] = useState(false);

  const [templateUrl, setTemplateUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState('John Doe');
  const [config, setConfig] = useState({
    name_x: 20,
    name_y: 40,
    name_width: 60,
    name_height: 10,
    font_size: 48,
    font_color: '#000000',
    font_family: 'Inter, sans-serif',
    only_checked_in: false,
    is_active: false,
  });

  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [isImageLoaded, setIsImageLoaded] = useState(false);
  const [rndPos, setRndPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [viewScale, setViewScale] = useState(1);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (isImageLoaded && imageSize.width > 0) {
      const currentHeight = (800 * imageSize.height) / imageSize.width;
      setRndPos({
        x: (Number(config.name_x) / 100) * 800,
        y: (Number(config.name_y) / 100) * currentHeight
      });
    }
  }, [isImageLoaded, imageSize, config.name_x, config.name_y]);

  useEffect(() => {
    const updateScale = () => {
      if (wrapperRef.current) {
        const availableWidth = wrapperRef.current.offsetWidth;
        const scale = availableWidth / 800;
        setViewScale(Math.min(scale, 1.125));
      }
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [templateUrl]);

  useEffect(() => {
    const resolveId = async () => {
      if (!eventId) return;
      if (isUuid(eventId)) {
        setResolvedEventId(eventId);
        return;
      }
      try {
        const { data, error } = await supabase
          .from('events')
          .select('id')
          .eq('slug', eventId)
          .maybeSingle();
        if (data?.id) {
          setResolvedEventId(data.id);
        } else {
          setIsInvalidId(true);
          setIsLoading(false);
        }
      } catch (err) {
        setIsInvalidId(true);
        setIsLoading(false);
      }
    };
    resolveId();
  }, [eventId]);

  useEffect(() => {
    if (!resolvedEventId) return;
    loadConfig(resolvedEventId);
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Dancing+Script:wght@400;700&family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Montserrat:wght@400;600&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
    return () => { document.head.removeChild(link); };
  }, [resolvedEventId]);

  const loadConfig = async (id: string) => {
    try {
      const { data, error } = await supabase
        .from('event_certificates')
        .select('*')
        .eq('event_id', id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;
      
      if (data) {
        setTemplateUrl(data.template_url);
        setConfig({
          name_x: data.name_x || 20,
          name_y: data.name_y || 40,
          name_width: data.name_width || 60,
          name_height: data.name_height || 10,
          font_size: data.font_size || 48,
          font_color: data.font_color || '#000000',
          font_family: data.font_family || 'Inter, sans-serif',
          only_checked_in: !!data.only_checked_in,
          is_active: !!data.is_active
        });
      }
    } catch (error) {
      console.error('Error loading config:', error);
      toast({
        title: 'Error',
        description: 'Failed to load certificate configuration',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !resolvedEventId) return;

    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Invalid file type',
        description: 'Please upload an image file (JPG, PNG)',
        variant: 'destructive'
      });
      return;
    }

    try {
      if (file.size > 5 * 1024 * 1024) {
        toast({
          title: 'File too large',
          description: 'Maximum 5MB allowed.',
          variant: 'destructive'
        });
        return;
      }

      setUploading(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${resolvedEventId}/certificate_${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('certificates')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('certificates')
        .getPublicUrl(fileName);

      setTemplateUrl(publicUrl);
      toast({
        title: 'Uploaded!',
        description: 'Template uploaded successfully',
      });
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: 'Upload failed',
        description: 'Failed to upload template',
        variant: 'destructive'
      });
    } finally {
      setUploading(false);
    }
  };

  const clearTemplate = () => {
    setTemplateUrl(null);
  };

  const { toast: shadcnToast } = useToast();

  const handleSave = async () => {
    if (!resolvedEventId || !templateUrl) return;

    setIsSaving(true);
    const { id, update } = shadcnToast({
      title: 'Saving configuration...',
      description: 'Updating certificate settings...',
    });

    try {
      const { data: existing } = await supabase
        .from('event_certificates')
        .select('id')
        .eq('event_id', resolvedEventId)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('event_certificates')
          .update({
            template_url: templateUrl,
            ...config,
            updated_at: new Date().toISOString()
          })
          .eq('event_id', resolvedEventId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('event_certificates')
          .insert({
            event_id: resolvedEventId,
            template_url: templateUrl,
            ...config
          });
        if (error) throw error;
      }
      
      update({
        id,
        title: 'Success!',
        description: 'Configuration saved successfully',
        variant: 'success'
      });
    } catch (error: any) {
      console.error('Save error:', error);
      update({
        id,
        title: 'Save failed',
        description: error.message || 'Failed to save configuration',
        variant: 'destructive'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadPreview = async () => {
    if (!containerRef.current || !templateUrl) return;

    try {
      setIsDownloadingPreview(true);
      await new Promise(res => setTimeout(res, 800));
      
      const element = containerRef.current;
      const dataUrl = await toPng(element, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#ffffff',
      });
      
      const link = document.createElement('a');
      link.download = `certificate_preview_${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      
      toast({
        title: 'Success!',
        description: 'Preview image downloaded successfully',
        variant: 'success'
      });
    } catch (err) {
      console.error('Download error:', err);
      toast({
        title: 'Download failed',
        description: 'Failed to generate preview image',
        variant: 'destructive'
      });
    } finally {
      setIsDownloadingPreview(false);
    }
  };

  if (isInvalidId) {
    return (
      <div className="flex flex-col justify-center items-center min-h-screen p-4 text-center">
        <div className="bg-red-50 dark:bg-red-900/20 p-8 rounded-2xl max-w-md border border-red-100 dark:border-red-900/30">
          <h2 className="text-xl font-bold text-red-800 dark:text-red-300 mb-2">Event Not Found</h2>
          <p className="text-sm text-red-600 dark:text-red-400 mb-6">
            We couldn't find an event matching <code>"{eventId}"</code>. Please check the URL or try again.
          </p>
          <Button onClick={() => navigate('/my-events')} variant="outline" className="border-red-200 dark:border-red-800">
            Back to My Events
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading || !resolvedEventId) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full relative bg-gray-50/50 dark:bg-gray-900 pb-12 overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 z-0 dark:opacity-30"
        style={{
          backgroundImage: `radial-gradient(circle at top right, rgba(56, 193, 182, 0.5), transparent 70%)`,
          filter: "blur(80px)",
          backgroundRepeat: "no-repeat",
        }}
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-4 relative z-10">
        <button
          onClick={() => navigate(`/event/${eventId}/manage?tab=certificates`)}
          className="flex items-center text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white mb-4 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Certificates
        </button>

        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Certificate Configuration</h1>
          <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
            Upload a template and configure typography to generate participant certificates.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-4 lg:col-span-1">
            <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md p-5 rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 space-y-4">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Typography</h2>
              
              <div>
                <label className="block text-xs font-medium leading-6 text-gray-900 dark:text-gray-100 mb-1">Preview Text</label>
                <input
                  type="text"
                  value={previewText}
                  onChange={(e) => setPreviewText(e.target.value)}
                  className="block w-full rounded-md border-0 py-1.5 px-3 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6 dark:bg-gray-800 dark:text-white dark:ring-gray-700"
                  placeholder="John Doe"
                />
              </div>



              <div>
                <label className="block text-xs font-medium leading-6 text-gray-900 dark:text-gray-100 mb-1">Font Family</label>
                <div className="relative">
                  <select
                    value={config.font_family}
                    onChange={(e) => setConfig({ ...config, font_family: e.target.value })}
                    className="block w-full rounded-md border-0 py-1.5 pl-3 pr-12 appearance-none text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6 dark:bg-gray-800 dark:text-white dark:ring-gray-700 bg-transparent"
                  >
                    {FONTS.map(font => (
                      <option key={font.value} value={font.value} style={{ fontFamily: font.value }}>
                        {font.name}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-4">
                    <ChevronDown className="h-4 w-4 text-gray-500 dark:text-gray-400" strokeWidth={2.5} aria-hidden="true" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs justify-between flex font-medium leading-6 text-gray-900 dark:text-gray-100 mb-1">
                  <span>Font Size</span>
                  <span className="text-gray-500">{config.font_size}px</span>
                </label>
                <GlowSlider
                  min={10}
                  max={150}
                  step={1}
                  value={[config.font_size]}
                  onValueChange={(vals) => setConfig({ ...config, font_size: vals[0] })}
                  className="py-4"
                />
              </div>

              <div>
                <label className="block text-xs font-medium leading-6 text-gray-900 dark:text-gray-100 mb-1">Font Color</label>
                <div className="flex gap-3">
                  <div className="relative rounded-md ring-1 ring-inset ring-gray-300 dark:ring-gray-700 overflow-hidden w-14 h-9 flex-shrink-0 shadow-sm">
                    <input
                      type="color"
                      value={config.font_color}
                      onChange={(e) => setConfig({ ...config, font_color: e.target.value })}
                      className="absolute -top-4 -left-4 w-24 h-24 cursor-pointer"
                    />
                  </div>
                  <input
                    type="text"
                    value={config.font_color.toUpperCase()}
                    onChange={(e) => setConfig({ ...config, font_color: e.target.value })}
                    className="flex-1 rounded-md border-0 py-1.5 text-center font-mono uppercase tracking-wider text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6 dark:bg-gray-800 dark:text-white dark:ring-gray-700"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md p-5 rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 space-y-4">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Visibility</h2>
              
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-xs font-medium leading-6 text-gray-900 dark:text-gray-100">Make Active</label>
                  <p className="text-[10px] text-gray-500">Enable certificate viewing for attendees</p>
                </div>
                <Switch
                  checked={config.is_active}
                  onCheckedChange={(checked) => setConfig({ ...config, is_active: checked })}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-xs font-medium leading-6 text-gray-900 dark:text-gray-100">Only Checked-in</label>
                  <p className="text-[10px] text-gray-500">Only show to attendees who checked-in</p>
                </div>
                <Switch
                  checked={config.only_checked_in}
                  onCheckedChange={(checked) => setConfig({ ...config, only_checked_in: checked })}
                />
              </div>
            </div>

            <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md p-5 rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 space-y-3">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Actions</h2>
              <div className="flex flex-col gap-3 pt-2">
                <Button 
                  onClick={handleSave} 
                  disabled={!templateUrl || isSaving} 
                  variant="outline"
                  className="w-full h-10 px-4 rounded-xl border border-green-600/70 dark:border-green-500/60 text-green-700 dark:text-green-300 bg-green-50/70 dark:bg-green-950/40 hover:bg-green-100/70 hover:text-green-800 dark:hover:bg-green-900/40 dark:hover:text-green-200 shadow-sm transition-colors text-sm font-semibold flex items-center justify-center gap-2"
                >
                  {isSaving && <Loader size="sm" />}
                  Save Configuration
                </Button>

                <Button 
                  onClick={handleDownloadPreview} 
                  disabled={!templateUrl || isDownloadingPreview} 
                  variant="outline"
                  className="w-full h-10 px-4 rounded-xl border border-blue-600/70 dark:border-blue-500/60 text-blue-700 dark:text-blue-300 bg-blue-50/30 dark:bg-blue-950/20 hover:bg-blue-100/50 hover:text-blue-800 dark:hover:bg-blue-900/40 dark:hover:text-green-200 shadow-sm transition-colors text-sm font-semibold flex items-center justify-center gap-2"
                >
                  {isDownloadingPreview && <Loader size="sm" />}
                  Download Preview
                </Button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white/80 dark:bg-gray-900/60 backdrop-blur-md p-5 rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-800/50 h-full min-h-[500px] flex flex-col relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">Preview & Mapping</h2>
                {templateUrl && (
                  <Button variant="ghost" size="sm" onClick={clearTemplate} className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20">
                    <Trash2 className="w-4 h-4 mr-2" />
                    Remove Template
                  </Button>
                )}
              </div>

              {templateUrl ? (
                <div 
                  ref={wrapperRef}
                  className="relative flex-1 bg-gray-100 dark:bg-gray-900/50 rounded-lg overflow-hidden flex flex-col items-center p-4 border border-gray-200 dark:border-gray-800 touch-none"
                  style={{ minHeight: '400px' }}
                >
                  {(() => {
                    const currentHeight = imageSize.width > 0 ? (800 * imageSize.height) / imageSize.width : 565;
                    return (
                      <div 
                        ref={containerRef}
                        className="relative shadow-2xl ring-1 ring-gray-900/10 dark:ring-white/10 select-none origin-top transition-transform"
                        style={{
                          width: '800px',
                          height: `${currentHeight}px`,
                          transform: `scale(${viewScale})`,
                          marginBottom: `${currentHeight * (viewScale - 1)}px`
                        }}
                      >
                        <img 
                          src={templateUrl} 
                          alt="Certificate Template" 
                          className="w-full h-full object-contain pointer-events-none rounded"
                          onLoad={(e) => {
                            const img = e.target as HTMLImageElement;
                            setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
                            setIsImageLoaded(true);
                          }}
                        />
                        {isImageLoaded && imageSize.width > 0 && containerRef.current && (
                          <Rnd
                            key={`rnd-${resolvedEventId}-${imageSize.width}-${imageSize.height}`}
                            bounds="parent"
                            position={rndPos}
                            size={{
                              width: `${config.name_width}%`,
                              height: `${config.name_height}%`,
                            }}
                            onDragStop={(e, d) => {
                              const currentHeight = (800 * imageSize.height) / imageSize.width;
                              const newX = (d.x / 800) * 100;
                              const newY = (d.y / currentHeight) * 100;
                              setRndPos({ x: d.x, y: d.y });
                              setConfig(prev => ({
                                ...prev,
                                name_x: newX,
                                name_y: newY,
                              }));
                            }}
                            onResizeStop={(e, direction, ref, delta, position) => {
                              const currentHeight = (800 * imageSize.height) / imageSize.width;
                              const newX = (position.x / 800) * 100;
                              const newY = (position.y / currentHeight) * 100;
                              setRndPos({ x: position.x, y: position.y });
                              setConfig(prev => ({
                                ...prev,
                                name_width: (ref.offsetWidth / 800) * 100,
                                name_height: (ref.offsetHeight / currentHeight) * 100,
                                name_x: newX,
                                name_y: newY,
                              }));
                            }}
                            scale={viewScale}
                            className={`transition-colors ${isDownloadingPreview ? 'border-none bg-transparent' : 'border-2 border-indigo-500/80 border-dashed bg-indigo-500/10 cursor-move hover:bg-indigo-500/20'}`}
                          >
                        <div className="w-full h-full flex items-center justify-center">
                          <span 
                            style={{
                              fontSize: `${config.font_size}px`,
                              color: config.font_color,
                              fontFamily: config.font_family,
                              fontWeight: 'bold',
                              whiteSpace: 'nowrap',
                              textAlign: 'center',
                              pointerEvents: 'none',
                              textShadow: '0 1px 2px rgba(0,0,0,0.1)'
                            }}
                          >
                            {previewText || 'Preview Text'}
                          </span>
                        </div>
                      </Rnd>
                    )}
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl bg-gray-50/50 dark:bg-gray-800/20 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/40 relative">
                  <input 
                    id="file-upload" 
                    type="file" 
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                    accept="image/png, image/jpeg" 
                    onChange={handleImageUpload} 
                    disabled={uploading} 
                  />
                  <div className="text-center pointer-events-none">
                    <div className="flex justify-center mb-4">
                      <div className="p-4 bg-white dark:bg-gray-800 rounded-full shadow-sm ring-1 ring-gray-900/5 dark:ring-white/10">
                        {uploading ? (
                          <Loader size="lg" className="text-indigo-600" />
                        ) : (
                          <ImageIcon className="w-10 h-10 text-gray-400" />
                        )}
                      </div>
                    </div>
                    {uploading ? (
                      <p className="text-sm font-medium text-gray-900 dark:text-white">Uploading template...</p>
                    ) : (
                      <>
                        <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">Upload template</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 max-w-xs mx-auto mb-4">
                          Drag and drop your certificate design here or click to browse files
                        </p>
                        <span className="inline-flex items-center rounded-md bg-white dark:bg-gray-800 px-3 py-2 text-sm font-medium text-indigo-600 shadow-sm ring-1 ring-inset ring-gray-300 dark:ring-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                          Select Image
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
