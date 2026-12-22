import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  createServerSupabaseAdmin,
  extractStoragePathFromUrl,
  verifyAdminSessionFromRequest,
} from '@/lib/adminAuth';
import { detectRasterMimeFromBytes } from '@/lib/imageValidation';
import {
  PUBLIC_PROGRESS_OPTIONS,
  type CivicReport,
  type PublicProgress,
} from '@/lib/types';

export const runtime = 'nodejs';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_ACTIONS = new Set(['approve', 'reject', 'progress']);
const ALLOWED_PROGRESS = new Set<string>(PUBLIC_PROGRESS_OPTIONS);
const EVIDENCE_BUCKET = 'civic-evidence';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyAdminSessionFromRequest(request)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { id } = await context.params;
  if (!id || !UUID_RE.test(id)) {
    return NextResponse.json(
      { error: 'Invalid report identifier' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let body: {
    action?: unknown;
    note?: unknown;
    reason?: unknown;
    progress?: unknown;
  };
  try {
    const raw = await request.text();
    if (!raw || raw.length > 4096) {
      return NextResponse.json(
        { error: 'Invalid request payload' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    body = JSON.parse(raw) as typeof body;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON payload' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const action = typeof body.action === 'string' ? body.action.trim() : '';
  if (!ALLOWED_ACTIONS.has(action)) {
    return NextResponse.json(
      { error: 'Unsupported moderation action' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const supabase = createServerSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { cloudConfigured: false },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const { data: existing, error: fetchError } = await supabase
      .from('civic_reports')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (fetchError || !existing) {
      return NextResponse.json(
        { cloudConfigured: true, error: 'Report not found' },
        { status: fetchError ? 500 : 404, headers: NO_STORE_HEADERS }
      );
    }

    const current = existing as CivicReport;
    const now = new Date().toISOString();

    if (action === 'approve') {
      if (current.status === 'REJECTED') {
        return NextResponse.json(
          {
            error:
              'Rejected reports have purged evidence and cannot be re-approved',
          },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }

      const cleanNote =
        typeof body.note === 'string' && body.note.trim().length > 0
          ? body.note.trim().slice(0, 500)
          : 'Verified by human moderator for public awareness.';

      let publishedImageData = current.image_data;
      if (
        typeof publishedImageData === 'string' &&
        publishedImageData.startsWith('data:image/')
      ) {
        try {
          const match = /^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/i.exec(
            publishedImageData.trim()
          );
          if (match && match[2]) {
            const bytes = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
            const detectedMime = detectRasterMimeFromBytes(
              new Uint8Array(bytes.subarray(0, 12))
            );
            if (detectedMime) {
              const ext =
                detectedMime === 'image/png'
                  ? 'png'
                  : detectedMime === 'image/webp'
                    ? 'webp'
                    : 'jpg';
              const objectPath = `${randomUUID()}.${ext}`;
              const { error: uploadError } = await supabase.storage
                .from(EVIDENCE_BUCKET)
                .upload(objectPath, bytes, {
                  contentType: detectedMime,
                  upsert: false,
                });
              if (!uploadError) {
                const { data: urlData } = supabase.storage
                  .from(EVIDENCE_BUCKET)
                  .getPublicUrl(objectPath);
                if (urlData?.publicUrl) {
                  publishedImageData = urlData.publicUrl;
                }
              }
            }
          }
        } catch {
          // Fall back safely to existing EXIF-stripped image_data
        }
      }

      const nextLog = [
        ...current.audit_log,
        {
          timestamp: now,
          action: 'Approved for public awareness map',
          actor: 'Admin Moderator' as const,
          note: cleanNote,
        },
      ];

      const { data: updated, error: updateError } = await supabase
        .from('civic_reports')
        .update({
          status: 'APPROVED',
          image_data: publishedImageData,
          rejection_reason: null,
          audit_log: nextLog,
          updated_at: now,
        })
        .eq('id', id)
        .select('*')
        .single();

      if (updateError) {
        return NextResponse.json(
          { cloudConfigured: true, error: 'Unable to approve report' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        { cloudConfigured: true, report: updated },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    if (action === 'progress') {
      const progressVal =
        typeof body.progress === 'string' ? body.progress.trim() : '';
      if (!ALLOWED_PROGRESS.has(progressVal)) {
        return NextResponse.json(
          { error: 'Invalid progress state' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      if (current.status !== 'APPROVED') {
        return NextResponse.json(
          { error: 'Only approved reports can update public progress' },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }

      const progress = progressVal as PublicProgress;
      const cleanNote =
        typeof body.note === 'string' && body.note.trim().length > 0
          ? body.note.trim().slice(0, 500)
          : `Public progress stage updated to "${progress}".`;

      const nextLog = [
        ...current.audit_log,
        {
          timestamp: now,
          action: `Progress updated to ${progress}`,
          actor: 'Admin Moderator' as const,
          note: cleanNote,
        },
      ];

      const { data: updated, error: updateError } = await supabase
        .from('civic_reports')
        .update({
          public_progress: progress,
          audit_log: nextLog,
          updated_at: now,
        })
        .eq('id', id)
        .select('*')
        .single();

      if (updateError) {
        return NextResponse.json(
          { cloudConfigured: true, error: 'Unable to update progress' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        { cloudConfigured: true, report: updated },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    // action === 'reject' (permanent evidence purge)
    const cleanReason =
      typeof body.reason === 'string' && body.reason.trim().length >= 5
        ? body.reason.trim().slice(0, 500)
        : 'Insufficient or unverifiable evidence — purged per privacy policy.';

    const storagePath = extractStoragePathFromUrl(
      current.image_data,
      EVIDENCE_BUCKET
    );
    if (storagePath) {
      try {
        await supabase.storage.from(EVIDENCE_BUCKET).remove([storagePath]);
      } catch {
        // Proceed with DB image_data = null purge even if storage object already missing
      }
    }

    const nextLog = [
      ...current.audit_log,
      {
        timestamp: now,
        action: 'Rejected and evidence permanently purged',
        actor: 'Admin Moderator' as const,
        note: cleanReason,
      },
    ];

    let { data: updated, error: updateError } = await supabase
      .from('civic_reports')
      .update({
        status: 'REJECTED',
        image_data: null,
        exact_lat: null,
        exact_lng: null,
        rejection_reason: cleanReason,
        audit_log: nextLog,
        updated_at: now,
      })
      .eq('id', id)
      .select('*')
      .single();

    // Backward-safe fallback if live Postgres DB hasn't applied nullable exact_lat/exact_lng migration yet
    if (updateError && updateError.code === '23502') {
      console.warn(
        '[admin/reports] exact_lat/exact_lng NOT NULL constraint active; apply supabase/schema.sql migration to purge exact coordinates on reject.'
      );
      const retry = await supabase
        .from('civic_reports')
        .update({
          status: 'REJECTED',
          image_data: null,
          rejection_reason: cleanReason,
          audit_log: nextLog,
          updated_at: now,
        })
        .eq('id', id)
        .select('*')
        .single();
      updated = retry.data;
      updateError = retry.error;
    }

    if (updateError) {
      return NextResponse.json(
        { cloudConfigured: true, error: 'Unable to reject report' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { cloudConfigured: true, report: updated },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { cloudConfigured: true, error: 'Moderation request failed' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
