import { categoryLabel } from '../utils/formatters';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Crosshair,
  Loader2,
  MapPin,
  Sparkles,
  Upload,
} from 'lucide-react';
import { LeafletHazardMap } from '../components/LeafletHazardMap';
import { SafeImage } from '../components/SafeImage';
import { DEMO_DISTRICT_CENTER, DEMO_IMAGES } from '../data/demoHazards';
import { createReport } from '../services/civicLensApi';
import { API_CONFIG } from '../services/apiConfig';
import { compressImage, blobToDataUrl } from '../utils/image';
import { getDetectorHealth, type DetectorHealth, detectHazards, detectorCategoryLabel, DETECTOR_TO_REPORT } from '../services/detector';
import type { DetectorResponse } from '../services/detector';
import { HazardCategory, HazardReport, PageId } from '../types/hazard';

interface ReportHazardPageProps {
  existingReports: HazardReport[];
  onReportCreated: (report: HazardReport) => Promise<void>;
  onNavigate: (page: PageId) => void;
  onTrackReport: (id: string) => void;
}

const CATEGORY_OPTIONS: HazardCategory[] = [
  'Pothole',
  'Waterlogging',
  'Road damage',
  'Broken Streetlight',
  'Broken Traffic Signal',
  'Road obstruction',
  'Other',
];

const SAMPLE_PHOTOS: { label: string; url: string; category: HazardCategory }[] = [
  { label: 'Pothole Sample', url: DEMO_IMAGES.pothole, category: 'Pothole' },
  { label: 'Waterlogging Sample', url: DEMO_IMAGES.waterlogging, category: 'Waterlogging' },
  { label: 'Road obstruction Sample', url: DEMO_IMAGES.construction, category: 'Road obstruction' },
  { label: 'Road Damage Sample', url: DEMO_IMAGES.roadDamage, category: 'Road damage' },
];

export const ReportHazardPage: React.FC<ReportHazardPageProps> = ({
  existingReports,
  onReportCreated,
  onNavigate,
  onTrackReport,
}) => {
  const [category, setCategory] = useState<HazardCategory>('Pothole');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [latitude, setLatitude] = useState<number>(DEMO_DISTRICT_CENTER[0]);
  const [longitude, setLongitude] = useState<number>(DEMO_DISTRICT_CENTER[1]);
  const [imageUrl, setImageUrl] = useState<string>('');
  const [uploadError, setUploadError] = useState<string>('');
  const [detectionResult, setDetectionResult] = useState<DetectorResponse | null>(null);
  const [detectionStatus, setDetectionStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');
  const [detectionError, setDetectionError] = useState('');
  const detectionRequestId = useRef(0);
  const [detectorHealth, setDetectorHealth] = useState<DetectorHealth | null>(null);
  useEffect(() => {
    let alive = true;
    void getDetectorHealth().then((h) => alive && setDetectorHealth(h));
    return () => { alive = false; };
  }, []);
  const [gpsStatus, setGpsStatus] = useState<string>('');
  const [gpsLoading, setGpsLoading] = useState(false);

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState<HazardReport | null>(null);

  const runDetection = async (file: Blob, filename: string) => {
    const requestId = ++detectionRequestId.current;
    setDetectionResult(null);
    setDetectionError('');
    setDetectionStatus('loading');
    try {
      const result = await detectHazards(file, filename);
      if (requestId === detectionRequestId.current) {
        if (result.suggestion) setCategory(DETECTOR_TO_REPORT[result.suggestion.category]);
        setDetectionResult(result);
        setDetectionStatus('ready');
      }
    } catch (error) {
      if (requestId === detectionRequestId.current) {
        setDetectionError(error instanceof Error ? error.message : 'Detector service is unavailable.');
        setDetectionStatus('unavailable');
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      detectionRequestId.current += 1;
      setImageUrl('');
      setDetectionResult(null);
      setDetectionStatus('idle');
      setUploadError('Unsupported file format. Please upload a JPG, PNG, or WEBP photograph.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      detectionRequestId.current += 1;
      setImageUrl('');
      setDetectionResult(null);
      setDetectionStatus('idle');
      setUploadError('Image exceeds 25 MB. Please select a smaller road photograph.');
      return;
    }

    setImageUrl('');
    void (async () => {
      // Downscale first: phone photos are large, and the server and detector only need ~1600 px.
      const photo = await compressImage(file);
      void runDetection(photo, file.name.replace(/\.[^.]+$/, '') + '.jpg');
      try {
        setImageUrl(await blobToDataUrl(photo));
        setFormErrors((prev) => ({ ...prev, image: '' }));
      } catch {
        setUploadError('Unable to read the selected image file. Please try again.');
      }
    })();
    e.target.value = '';
  };

  const handleSamplePhoto = async (sample: (typeof SAMPLE_PHOTOS)[number]) => {
    const requestId = ++detectionRequestId.current;
    setImageUrl(sample.url);
    setCategory(sample.category);
    setUploadError('');
    setDetectionResult(null);
    setDetectionStatus('loading');
    setDetectionError('');
    setFormErrors((prev) => ({ ...prev, image: '' }));
    try {
      const response = await fetch(sample.url);
      if (!response.ok) throw new Error('Could not load the sample image.');
      const image = await response.blob();
      const filename = `${sample.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`;
      if (requestId === detectionRequestId.current) void runDetection(image, filename);
    } catch (error) {
      if (requestId === detectionRequestId.current) {
        setDetectionResult(null);
        setDetectionStatus('unavailable');
        setDetectionError(error instanceof Error ? error.message : 'Could not load the sample image.');
      }
    }
  };

  const handleUseGps = () => {
    setGpsStatus('');
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation unavailable. Please enter coordinates or click the map.');
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;
        setLatitude(lat);
        setLongitude(lng);
        if (!locationName.trim()) {
          setLocationName(`GPS Pin (${lat}, ${lng})`);
        }
        setGpsStatus(`GPS coordinates captured (${lat}, ${lng}). You can refine the pin on the map.`);
        setGpsLoading(false);
      },
      () => {
        setGpsStatus(
          'GPS permission denied or unavailable. Enter coordinates manually or click the map to place your pin.'
        );
        setGpsLoading(false);
      },
      { timeout: 6000 }
    );
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!imageUrl) {
      errors.image = 'Please upload a road photograph or select a demo inspection photo.';
    }
    if (description.trim().length < 12) {
      errors.description = 'Please enter at least 12 characters describing the road hazard.';
    }
    if (!locationName.trim()) {
      errors.locationName = 'Please provide a street intersection or landmark name.';
    }
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      errors.coords = 'Latitude must be between -90 and 90.';
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      errors.coords = 'Longitude must be between -180 and 180.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const created = await createReport({
        category,
        description,
        locationName,
        latitude,
        longitude,
        imageUrl,
        reporterName,
        aiSuggestion: detectionResult?.suggestion ?? null,
      });
      await onReportCreated(created);
      setSubmittedReport(created);
    } catch (error) {
      setFormErrors({ submit: error instanceof Error ? error.message : 'Could not save hazard report. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmittedReport(null);
    setDescription('');
    setLocationName('');
    setImageUrl('');
    detectionRequestId.current += 1;
    setDetectionResult(null);
    setDetectionStatus('idle');
    setDetectionError('');
    setFormErrors({});
    setUploadError('');
    setGpsStatus('');
  };

  if (submittedReport) {
    return (
      <div className="max-w-3xl mx-auto bg-[#162338] border border-white/[0.08] rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <div className="text-xs font-medium text-emerald-400 mb-1">
              {API_CONFIG.useMockService ? 'Submission Recorded · Local Demo Storage' : 'Submission Recorded · Saved to server'}
            </div>
            <h2 className="text-2xl font-bold text-white">
              Hazard Report Submitted Successfully
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Your report has been added to the Live Hazard Map and Operations Review Queue.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-white/[0.08]">
          <div>
            <div className="text-xs text-slate-400">Unique Report ID</div>
            <div className="text-lg font-mono font-bold text-[#3B82F6] mt-0.5">
              {submittedReport.id}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Initial Status</div>
            <div className="text-base font-semibold text-amber-400 mt-0.5">
              {submittedReport.status}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Location</div>
            <div className="text-sm font-medium text-white mt-0.5 truncate">
              {submittedReport.locationName}
            </div>
          </div>
        </div>

        <div className="h-52 rounded-xl overflow-hidden border border-white/10">
          <SafeImage
            src={submittedReport.imageUrl}
            alt={submittedReport.locationName}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onTrackReport(submittedReport.id)}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
          >
            Track Report {submittedReport.id}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="px-4 py-2.5 text-sm font-semibold text-slate-200 bg-[#111C2E] hover:bg-[#1a2b46] border border-white/15 rounded-lg cursor-pointer"
          >
            View on Live Hazard Map
          </button>
          <button
            type="button"
            onClick={handleResetForm}
            className="px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
          >
            Submit Another Report
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Citizen Reporting Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="lg:col-span-7 bg-[#162338] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div>
          <p className="text-xs text-teal-400 font-medium mb-1">
            Citizen Hazard Intake · Initial status: Pending
          </p>
          <h2 className="text-lg font-bold text-white">Submit a Roadway Hazard</h2>
        </div>

        {/* Photo Upload & Preview */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-300">
            Road Photograph <span className="text-red-400">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
            <label className="flex flex-col items-center justify-center border border-dashed border-white/20 hover:border-[#3B82F6] bg-[#0B1220] rounded-xl p-5 text-center cursor-pointer transition-colors min-h-[160px]">
              <Upload className="w-6 h-6 text-[#3B82F6] mb-2" />
              <span className="text-xs font-medium text-slate-200">
                Click to upload JPG, PNG, or WEBP
              </span>
              <span className="text-[11px] text-slate-400 mt-1">Up to 25 MB; resized automatically</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>

            <div className="rounded-xl overflow-hidden border border-white/10 bg-[#0B1220] min-h-[160px] flex items-center justify-center">
              {imageUrl ? (
                <SafeImage
                  src={imageUrl}
                  alt="Uploaded hazard preview"
                  className="w-full h-40 object-cover"
                />
              ) : (
                <span className="text-xs text-slate-500 px-4 text-center">
                  Image preview will appear here
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] text-slate-400">Quick demo photos:</span>
            {SAMPLE_PHOTOS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => void handleSamplePhoto(sample)}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-[#0B1220] border border-white/10 rounded-md cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>

          {(uploadError || formErrors.image) && (
            <p className="text-xs text-red-400 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{uploadError || formErrors.image}</span>
            </p>
          )}
        </div>

        {/* Category & Reporter */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="hazard-category" className="block text-xs font-medium text-slate-300 mb-1.5">
              Hazard Category <span className="text-red-400">*</span>
            </label>
            <select
              id="hazard-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as HazardCategory)}
              className="w-full px-3 py-2.5 text-sm bg-[#0B1220] border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {categoryLabel(opt)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="reporter-name" className="block text-xs font-medium text-slate-300 mb-1.5">
              Reporter Name (Optional)
            </label>
            <input
              id="reporter-name"
              type="text"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              placeholder="e.g., A. Sharma"
              className="w-full px-3 py-2.5 text-sm bg-[#0B1220] border border-white/15 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
        </div>

        {/* Description + AI preview */}
        <div>
          <label htmlFor="hazard-desc" className="block text-xs font-medium text-slate-300 mb-1.5">
            Hazard Description <span className="text-red-400">*</span>
          </label>
          <textarea
            id="hazard-desc"
            rows={3}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setFormErrors((prev) => ({ ...prev, description: '' }));
            }}
            placeholder="Describe lane impact, depth, standing water, or visibility obstructions..."
            className="w-full px-3 py-2.5 text-sm bg-[#0B1220] border border-white/15 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
          />
          {formErrors.description && (
            <p className="text-xs text-red-400 mt-1">{formErrors.description}</p>
          )}
          {detectorHealth && detectorHealth.status !== 'ready' && detectionStatus === 'idle' && (
            <p className="mt-2 text-xs text-amber-300">
              AI suggestions are off ({detectorHealth.status === 'weights_missing' ? 'no trained model installed' : detectorHealth.status === 'offline' ? 'detector service not running' : 'detector error'}). Choose the category yourself; the report still goes to human review.
            </p>
          )}
          {detectionStatus === 'loading' && (
            <div className="mt-2 flex items-center gap-2 text-xs text-sky-300 bg-[#0B1220] border border-sky-500/25 rounded-lg px-3 py-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Analyzing the selected photograph…
            </div>
          )}
          {detectionStatus === 'ready' && detectionResult?.suggestion && (
            <div className="mt-2 flex items-start gap-2 text-xs text-sky-300 bg-[#0B1220] border border-sky-500/25 rounded-lg px-3 py-2">
              <Sparkles className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>
                AI suggestion: <strong>{detectorCategoryLabel(detectionResult.suggestion.category)}</strong> ·{' '}
                {Math.round(detectionResult.suggestion.confidence * 100)}% confidence
                {detectionResult.suggestion.severity
                  ? ` · ${detectionResult.suggestion.severity} severity hint`
                  : ''}
                . AI-Generated Suggestion — Requires Moderator Verification. Waterlogging and obstructions are not detected by this model
                {detectionResult.suggestion.low_confidence ? ' (low confidence)' : ''}.
              </span>
            </div>
          )}
          {detectionStatus === 'ready' && detectionResult && !detectionResult.suggestion && (
            <p className="mt-2 text-xs text-slate-400">
              The model found no supported hazard in this photo. Your selected category is unchanged.
            </p>
          )}
          {detectionStatus === 'unavailable' && (
            <p className="mt-2 text-xs text-amber-300">
              AI detection unavailable: {detectionError} The report can still be submitted for human review.
            </p>
          )}
        </div>

        {/* Location Input & GPS */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <label htmlFor="hazard-location" className="block text-xs font-medium text-slate-300 mb-1.5">
                Street / Intersection Location <span className="text-red-400">*</span>
              </label>
              <input
                id="hazard-location"
                type="text"
                value={locationName}
                onChange={(e) => {
                  setLocationName(e.target.value);
                  setFormErrors((prev) => ({ ...prev, locationName: '' }));
                }}
                placeholder="e.g., Folsom St & 5th St"
                className="w-full px-3 py-2.5 text-sm bg-[#0B1220] border border-white/15 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <button
              type="button"
              onClick={handleUseGps}
              disabled={gpsLoading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-teal-300 bg-[#0B1220] hover:bg-[#132036] border border-teal-500/35 rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {gpsLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crosshair className="w-4 h-4" />
              )}
              <span>Use GPS Location</span>
            </button>
          </div>

          {formErrors.locationName && (
            <p className="text-xs text-red-400">{formErrors.locationName}</p>
          )}
          {gpsStatus && <p className="text-xs text-slate-300">{gpsStatus}</p>}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="hazard-lat" className="block text-xs font-medium text-slate-300 mb-1.5">
                Latitude
              </label>
              <input
                id="hazard-lat"
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B1220] border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <div>
              <label htmlFor="hazard-lng" className="block text-xs font-medium text-slate-300 mb-1.5">
                Longitude
              </label>
              <input
                id="hazard-lng"
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => setLongitude(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B1220] border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>
          {formErrors.coords && <p className="text-xs text-red-400">{formErrors.coords}</p>}
        </div>

        {formErrors.submit && (
          <p className="text-xs text-red-400">{formErrors.submit}</p>
        )}

        <div className="pt-2 flex items-center justify-between gap-4 border-t border-white/[0.08]">
          <span className="text-xs text-slate-400">
            Status on submission: <strong className="text-amber-400">Pending</strong>
          </span>
          <button
            type="submit"
            disabled={submitting || detectionStatus === 'loading'}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Submit Report</span>
          </button>
        </div>
      </form>

      {/* Interactive Pin Picker Map */}
      <div className="lg:col-span-5 bg-[#162338] border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Adjust Hazard Pin Location</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Click anywhere on the map or drag the blue pin to refine exact coordinates.
            </p>
          </div>
          <MapPin className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5" />
        </div>

        <LeafletHazardMap
          hazards={existingReports}
          heightClass="h-[400px]"
          pickerCoords={[latitude, longitude]}
          onPickerChange={(lat, lng) => {
            setLatitude(lat);
            setLongitude(lng);
          }}
        />

        <div className="bg-[#0B1220] border border-white/[0.08] rounded-lg p-3 text-xs text-slate-300 space-y-1">
          <div className="font-medium text-white">Selected Coordinates</div>
          <div className="font-mono text-teal-400">
            {latitude.toFixed(4)}, {longitude.toFixed(4)}
          </div>
          <p className="text-slate-400 pt-1">
            Tip: Place a pin near Folsom &amp; 5th St (37.7768, -122.4068) and verify it in Admin to watch Route B scoring adapt dynamically.
          </p>
        </div>
      </div>
    </div>
  );
};
