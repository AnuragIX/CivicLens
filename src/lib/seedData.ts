import { generalizeCoordinates } from '@/lib/privacy';
import type { CivicReport } from '@/lib/types';

function escapeXml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function makeIllustration(options: {
  bgTop: string;
  bgBottom: string;
  accent: string;
  label: string;
  sublabel: string;
  scene: 'road' | 'light' | 'drain' | 'waste' | 'water' | 'footpath' | 'suspicious';
}): string {
  const { bgTop, bgBottom, accent, scene } = options;
  const safeLabel = escapeXml(options.label);
  const safeSublabel = escapeXml(options.sublabel);

  let artwork = '';
  if (scene === 'road') {
    artwork = `
      <rect x="0" y="210" width="640" height="190" fill="#334155"/>
      <polygon points="270,210 370,210 470,400 170,400" fill="#475569"/>
      <line x1="320" y1="220" x2="320" y2="250" stroke="#F8FAFC" stroke-width="6" stroke-dasharray="18 14"/>
      <ellipse cx="305" cy="308" rx="68" ry="26" fill="#0F172A" opacity="0.72"/>
      <ellipse cx="305" cy="308" rx="52" ry="18" fill="#1E293B"/>
      <path d="M262 304 Q295 292 342 304 Q320 322 272 318 Z" fill="#64748B" opacity="0.65"/>
      <rect x="86" y="132" width="12" height="90" fill="#475569"/>
      <polygon points="92,102 126,158 58,158" fill="#FEF3C7" stroke="#D97706" stroke-width="5"/>
      <text x="92" y="149" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="700" fill="#92400E">!</text>
    `;
  } else if (scene === 'light') {
    artwork = `
      <rect x="0" y="255" width="640" height="145" fill="#1E293B"/>
      <rect x="0" y="248" width="640" height="10" fill="#475569"/>
      <rect x="295" y="72" width="12" height="184" fill="#334155"/>
      <path d="M307 78 L368 78 L382 96" stroke="#334155" stroke-width="9" fill="none" stroke-linecap="round"/>
      <rect x="368" y="92" width="38" height="14" rx="4" fill="#64748B"/>
      <line x1="378" y1="120" x2="396" y2="138" stroke="#DC2626" stroke-width="5" stroke-linecap="round"/>
      <line x1="396" y1="120" x2="378" y2="138" stroke="#DC2626" stroke-width="5" stroke-linecap="round"/>
      <rect x="65" y="162" width="110" height="92" rx="4" fill="#334155"/>
      <rect x="470" y="176" width="120" height="78" rx="4" fill="#334155"/>
      <rect x="85" y="182" width="18" height="22" rx="2" fill="#FDE68A" opacity="0.55"/>
      <rect x="125" y="182" width="18" height="22" rx="2" fill="#FDE68A" opacity="0.35"/>
      <rect x="505" y="196" width="22" height="22" rx="2" fill="#FDE68A" opacity="0.45"/>
    `;
  } else if (scene === 'drain') {
    artwork = `
      <rect x="0" y="220" width="640" height="180" fill="#475569"/>
      <rect x="0" y="210" width="640" height="20" fill="#94A3B8"/>
      <rect x="140" y="246" width="360" height="58" rx="6" fill="#0F172A"/>
      <g stroke="#64748B" stroke-width="7">
        <line x1="175" y1="246" x2="175" y2="304"/>
        <line x1="220" y1="246" x2="220" y2="304"/>
        <line x1="265" y1="246" x2="265" y2="304"/>
        <line x1="310" y1="246" x2="310" y2="304"/>
        <line x1="355" y1="246" x2="355" y2="304"/>
        <line x1="400" y1="246" x2="400" y2="304"/>
        <line x1="445" y1="246" x2="445" y2="304"/>
      </g>
      <path d="M90 318 Q180 282 280 310 T540 302 L560 356 L70 356 Z" fill="#0284C7" opacity="0.48"/>
      <circle cx="242" cy="272" r="14" fill="#A16207" opacity="0.85"/>
      <circle cx="290" cy="262" r="11" fill="#15803D" opacity="0.8"/>
      <circle cx="342" cy="275" r="15" fill="#B45309" opacity="0.8"/>
    `;
  } else if (scene === 'waste') {
    artwork = `
      <rect x="0" y="250" width="640" height="150" fill="#CBD5E1"/>
      <rect x="200" y="156" width="136" height="128" rx="8" fill="#0D9488"/>
      <rect x="190" y="140" width="156" height="22" rx="6" fill="#0F766E"/>
      <rect x="234" y="190" width="68" height="10" rx="5" fill="#CCFBF1"/>
      <rect x="234" y="212" width="68" height="10" rx="5" fill="#CCFBF1" opacity="0.7"/>
      <rect x="358" y="232" width="88" height="52" rx="18" fill="#64748B"/>
      <circle cx="385" cy="238" r="18" fill="#94A3B8"/>
      <circle cx="430" cy="266" r="16" fill="#475569"/>
      <circle cx="176" cy="274" r="16" fill="#94A3B8"/>
      <circle cx="342" cy="146" r="12" fill="#0F766E"/>
    `;
  } else if (scene === 'water') {
    artwork = `
      <rect x="0" y="258" width="640" height="142" fill="#CBD5E1"/>
      <rect x="255" y="264" width="130" height="22" rx="4" fill="#94A3B8"/>
      <rect x="302" y="138" width="24" height="128" rx="4" fill="#1E3A5F"/>
      <rect x="292" y="128" width="44" height="18" rx="4" fill="#0F172A"/>
      <path d="M326 168 L368 168 L368 188" stroke="#1E3A5F" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M300 144 L232 198" stroke="#334155" stroke-width="10" stroke-linecap="round"/>
      <ellipse cx="368" cy="294" rx="48" ry="12" fill="#0284C7" opacity="0.45"/>
      <path d="M368 206 C379 224 381 236 368 242 C355 236 357 224 368 206 Z" fill="#0EA5E9"/>
    `;
  } else if (scene === 'footpath') {
    artwork = `
      <rect x="0" y="246" width="640" height="154" fill="#94A3B8"/>
      <rect x="0" y="232" width="640" height="26" fill="#E2E8F0"/>
      <g stroke="#CBD5E1" stroke-width="4">
        <line x1="120" y1="258" x2="70" y2="400"/>
        <line x1="250" y1="258" x2="230" y2="400"/>
        <line x1="390" y1="258" x2="410" y2="400"/>
        <line x1="520" y1="258" x2="570" y2="400"/>
      </g>
      <polygon points="260,295 360,285 385,335 245,330" fill="#475569"/>
      <rect x="278" y="294" width="62" height="20" rx="2" transform="rotate(-12 309 304)" fill="#CBD5E1"/>
      <rect x="148" y="138" width="12" height="96" fill="#1E3A5F"/>
      <rect x="116" y="114" width="76" height="44" rx="6" fill="#0D9488"/>
      <circle cx="154" cy="136" r="12" fill="#FFFFFF" opacity="0.9"/>
    `;
  } else {
    artwork = `
      <rect x="0" y="0" width="640" height="400" fill="#FEF2F2"/>
      <rect x="150" y="96" width="340" height="196" rx="16" fill="#FFFFFF" stroke="#FECACA" stroke-width="4" stroke-dasharray="10 8"/>
      <circle cx="320" cy="176" r="34" fill="#FEE2E2"/>
      <path d="M320 156 L320 182" stroke="#DC2626" stroke-width="6" stroke-linecap="round"/>
      <circle cx="320" cy="196" r="4" fill="#DC2626"/>
      <text x="320" y="246" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="600" fill="#991B1B">Low-Evidence / Flagged Upload</text>
      <text x="320" y="270" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#B91C1C">Pending human moderator inspection</text>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${bgTop}"/>
        <stop offset="100%" stop-color="${bgBottom}"/>
      </linearGradient>
    </defs>
    <rect width="640" height="400" fill="url(#g)"/>
    ${artwork}
    <rect x="20" y="20" width="214" height="30" rx="15" fill="#FFFFFF" fill-opacity="0.92" stroke="${accent}" stroke-width="1.5"/>
    <circle cx="38" cy="35" r="5" fill="${accent}"/>
    <text x="51" y="40" font-family="sans-serif" font-size="12" font-weight="600" fill="#0F172A">DEMO ILLUSTRATION</text>
    <rect x="0" y="346" width="640" height="54" fill="#0F172A" fill-opacity="0.82"/>
    <text x="24" y="370" font-family="sans-serif" font-size="15" font-weight="600" fill="#FFFFFF">${safeLabel}</text>
    <text x="24" y="388" font-family="sans-serif" font-size="12" fill="#CBD5E1">${safeSublabel}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildSeedReport(
  partial: Omit<CivicReport, 'public_lat' | 'public_lng' | 'exact_lat' | 'exact_lng'> & {
    exact_lat: number;
    exact_lng: number;
  }
): CivicReport {
  const { public_lat, public_lng } = generalizeCoordinates(
    partial.exact_lat,
    partial.exact_lng,
    partial.tracking_id
  );
  return {
    ...partial,
    public_lat,
    public_lng,
  };
}

export function createSeedReports(): CivicReport[] {
  return [
    buildSeedReport({
      id: '11111111-1111-4111-8111-000000000001',
      tracking_id: 'CL-2026-RN01',
      title: 'Deep potholes near school crossing zone',
      description:
        'Multiple wide potholes have formed along the main tarmac stretch used by morning school buses and bicycles. Water pools inside them after light rain, making the edges hard to judge for commuters.',
      category: 'Damaged Roads',
      severity: 'High',
      locality: 'Station Road, Rangia, Assam',
      city: 'Rangia',
      state: 'Assam',
      exact_lat: 26.4396,
      exact_lng: 91.6285,
      image_data: makeIllustration({
        bgTop: '#E0F2FE',
        bgBottom: '#F8FAFC',
        accent: '#0D9488',
        label: 'Station Road — School Crossing Stretch',
        sublabel: 'Rangia, Assam · EXIF metadata removed on upload',
        scene: 'road',
      }),
      exif_stripped: true,
      status: 'APPROVED',
      public_progress: 'Community Highlighted',
      ai_screening: {
        verdict: 'LIKELY_VALID',
        confidence: 0.91,
        flags: [],
        summary:
          'Road surface damage and clear daylight landmark framing detected. Passed automated pre-screening for human review.',
        mode: 'FALLBACK_HEURISTIC',
      },
      rejection_reason: null,
      upvotes: 42,
      audit_log: [
        {
          timestamp: '2026-12-10T08:14:00.000Z',
          action: 'Report submitted anonymously (EXIF stripped)',
          actor: 'Citizen',
          note: 'Coordinates generalized for public display.',
        },
        {
          timestamp: '2026-12-10T08:14:04.000Z',
          action: 'Automated pre-screening completed',
          actor: 'AI Screener',
          note: 'Advisory verdict: LIKELY_VALID (91% confidence).',
        },
        {
          timestamp: '2026-12-10T10:32:00.000Z',
          action: 'Approved for public awareness map',
          actor: 'Admin Moderator',
          note: 'Visible road hazard near school zone; safe for public listing.',
        },
      ],
      created_at: '2026-12-10T08:14:00.000Z',
      updated_at: '2026-12-18T14:20:00.000Z',
    }),
    buildSeedReport({
      id: '11111111-1111-4111-8111-000000000002',
      tracking_id: 'CL-2026-RN02',
      title: 'Two non-functional streetlights on evening lane',
      description:
        'A pair of overhead LED fixtures along the pedestrian stretch have remained dark after sunset for nearly a week, reducing visibility for students and shopkeepers returning home.',
      category: 'Streetlights & Safety',
      severity: 'Medium',
      locality: 'College Road Vicinity, Rangia, Assam',
      city: 'Rangia',
      state: 'Assam',
      exact_lat: 26.4442,
      exact_lng: 91.6194,
      image_data: makeIllustration({
        bgTop: '#CBD5E1',
        bgBottom: '#475569',
        accent: '#0D9488',
        label: 'College Road — Evening Pedestrian Lane',
        sublabel: 'Rangia, Assam · EXIF metadata removed on upload',
        scene: 'light',
      }),
      exif_stripped: true,
      status: 'APPROVED',
      public_progress: 'Reported & Verified',
      ai_screening: {
        verdict: 'LIKELY_VALID',
        confidence: 0.84,
        flags: [],
        summary:
          'Low-light image is consistent with a streetlight outage report. No spam patterns found.',
        mode: 'FALLBACK_HEURISTIC',
      },
      rejection_reason: null,
      upvotes: 19,
      audit_log: [
        {
          timestamp: '2026-12-12T18:45:00.000Z',
          action: 'Report submitted anonymously (EXIF stripped)',
          actor: 'Citizen',
          note: 'No personal identifiers collected.',
        },
        {
          timestamp: '2026-12-12T18:45:03.000Z',
          action: 'Automated pre-screening completed',
          actor: 'AI Screener',
          note: 'Advisory verdict: LIKELY_VALID (84% confidence).',
        },
        {
          timestamp: '2026-12-13T09:15:00.000Z',
          action: 'Approved for public awareness map',
          actor: 'Admin Moderator',
          note: 'Valid public safety issue; coordinates remain generalized.',
        },
      ],
      created_at: '2026-12-12T18:45:00.000Z',
      updated_at: '2026-12-13T09:15:00.000Z',
    }),
    buildSeedReport({
      id: '11111111-1111-4111-8111-000000000003',
      tracking_id: 'CL-2026-RN03',
      title: 'Clogged roadside storm drain causing waterlogging',
      description:
        'Plastic packaging and silt have blocked the roadside grating beside the bus bay. Even brief showers lead to standing water spilling across the pedestrian crossing area.',
      category: 'Drainage & Waterlogging',
      severity: 'High',
      locality: 'RG Baruah Road Area, Guwahati, Assam',
      city: 'Guwahati',
      state: 'Assam',
      exact_lat: 26.1645,
      exact_lng: 91.7745,
      image_data: makeIllustration({
        bgTop: '#E2E8F0',
        bgBottom: '#F1F5F9',
        accent: '#0D9488',
        label: 'RG Baruah Road — Storm Drain Grating',
        sublabel: 'Guwahati, Assam · EXIF metadata removed on upload',
        scene: 'drain',
      }),
      exif_stripped: true,
      status: 'APPROVED',
      public_progress: 'Community Highlighted',
      ai_screening: {
        verdict: 'LIKELY_VALID',
        confidence: 0.93,
        flags: [],
        summary:
          'Sharp daytime framing with visible drainage blockage and pooled runoff. Recommended for human verification.',
        mode: 'FALLBACK_HEURISTIC',
      },
      rejection_reason: null,
      upvotes: 63,
      audit_log: [
        {
          timestamp: '2026-12-08T11:20:00.000Z',
          action: 'Report submitted anonymously (EXIF stripped)',
          actor: 'Citizen',
          note: 'EXIF stripped client-side before storage.',
        },
        {
          timestamp: '2026-12-08T11:20:04.000Z',
          action: 'Automated pre-screening completed',
          actor: 'AI Screener',
          note: 'Advisory verdict: LIKELY_VALID (93% confidence).',
        },
        {
          timestamp: '2026-12-08T13:05:00.000Z',
          action: 'Approved for public awareness map',
          actor: 'Admin Moderator',
          note: 'High community impact corridor confirmed.',
        },
      ],
      created_at: '2026-12-08T11:20:00.000Z',
      updated_at: '2026-12-19T16:40:00.000Z',
    }),
    buildSeedReport({
      id: '11111111-1111-4111-8111-000000000004',
      tracking_id: 'CL-2026-RN04',
      title: 'Overflowing community waste bin near market',
      description:
        'The shared dry-waste bin at the lane corner reached capacity over the weekend and spillover bags were cleared following local volunteer coordination and pickup schedule update.',
      category: 'Sanitation & Garbage',
      severity: 'Medium',
      locality: 'BTM Layout 2nd Stage, Bengaluru, Karnataka',
      city: 'Bengaluru',
      state: 'Karnataka',
      exact_lat: 12.9166,
      exact_lng: 77.6101,
      image_data: makeIllustration({
        bgTop: '#F0FDFA',
        bgBottom: '#E2E8F0',
        accent: '#0D9488',
        label: 'BTM Layout 2nd Stage — Waste Collection Point',
        sublabel: 'Bengaluru, Karnataka · Marked resolved after follow-up',
        scene: 'waste',
      }),
      exif_stripped: true,
      status: 'APPROVED',
      public_progress: 'Marked Resolved',
      ai_screening: {
        verdict: 'LIKELY_VALID',
        confidence: 0.88,
        flags: [],
        summary:
          'Clear public waste bin overflow visible with neutral, non-identifying street background.',
        mode: 'FALLBACK_HEURISTIC',
      },
      rejection_reason: null,
      upvotes: 28,
      audit_log: [
        {
          timestamp: '2026-12-03T07:50:00.000Z',
          action: 'Report submitted anonymously (EXIF stripped)',
          actor: 'Citizen',
          note: 'Location generalized ~200m.',
        },
        {
          timestamp: '2026-12-03T07:50:03.000Z',
          action: 'Automated pre-screening completed',
          actor: 'AI Screener',
          note: 'Advisory verdict: LIKELY_VALID (88% confidence).',
        },
        {
          timestamp: '2026-12-03T09:10:00.000Z',
          action: 'Approved for public awareness map',
          actor: 'Admin Moderator',
          note: 'Verified public collection point.',
        },
        {
          timestamp: '2026-12-06T17:25:00.000Z',
          action: 'Progress updated to Marked Resolved',
          actor: 'Admin Moderator',
          note: 'Community follow-up confirmed bin cleared.',
        },
      ],
      created_at: '2026-12-03T07:50:00.000Z',
      updated_at: '2026-12-06T17:25:00.000Z',
    }),
    buildSeedReport({
      id: '11111111-1111-4111-8111-000000000005',
      tracking_id: 'CL-2026-RN05',
      title: 'Continuous leak at public handpump platform',
      description:
        'A loose gasket near the spout of the roadside drinking-water handpump keeps dripping continuously, wasting clean water and leaving the concrete platform slippery.',
      category: 'Water Supply',
      severity: 'Medium',
      locality: 'Tonk Road Vicinity, Jaipur, Rajasthan',
      city: 'Jaipur',
      state: 'Rajasthan',
      exact_lat: 26.8634,
      exact_lng: 75.7982,
      image_data: makeIllustration({
        bgTop: '#FFFBEB',
        bgBottom: '#E0F2FE',
        accent: '#0D9488',
        label: 'Tonk Road — Community Water Point',
        sublabel: 'Jaipur, Rajasthan · EXIF metadata removed on upload',
        scene: 'water',
      }),
      exif_stripped: true,
      status: 'APPROVED',
      public_progress: 'Reported & Verified',
      ai_screening: {
        verdict: 'LIKELY_VALID',
        confidence: 0.86,
        flags: [],
        summary:
          'Public water fixture and pooling area are clearly identifiable with no faces or license plates detected.',
        mode: 'FALLBACK_HEURISTIC',
      },
      rejection_reason: null,
      upvotes: 31,
      audit_log: [
        {
          timestamp: '2026-12-14T10:05:00.000Z',
          action: 'Report submitted anonymously (EXIF stripped)',
          actor: 'Citizen',
          note: 'EXIF metadata removed prior to saving.',
        },
        {
          timestamp: '2026-12-14T10:05:02.000Z',
          action: 'Automated pre-screening completed',
          actor: 'AI Screener',
          note: 'Advisory verdict: LIKELY_VALID (86% confidence).',
        },
        {
          timestamp: '2026-12-14T14:40:00.000Z',
          action: 'Approved for public awareness map',
          actor: 'Admin Moderator',
          note: 'Clear water conservation issue suitable for public tracking.',
        },
      ],
      created_at: '2026-12-14T10:05:00.000Z',
      updated_at: '2026-12-14T14:40:00.000Z',
    }),
    buildSeedReport({
      id: '11111111-1111-4111-8111-000000000006',
      tracking_id: 'CL-2026-RN06',
      title: 'Loose paving tiles outside bus bay footpath',
      description:
        'Three concrete footpath slabs adjacent to the public transit shelter have shifted unevenly, creating a minor tripping hazard for elderly pedestrians and wheelchair users.',
      category: 'Public Facilities',
      severity: 'Medium',
      locality: 'Shivajinagar Bus Bay Area, Pune, Maharashtra',
      city: 'Pune',
      state: 'Maharashtra',
      exact_lat: 18.5308,
      exact_lng: 73.8475,
      image_data: makeIllustration({
        bgTop: '#E2E8F0',
        bgBottom: '#F8FAFC',
        accent: '#D97706',
        label: 'Shivajinagar — Pedestrian Footpath Slabs',
        sublabel: 'Pune, Maharashtra · Awaiting human admin approval',
        scene: 'footpath',
      }),
      exif_stripped: true,
      status: 'PENDING_VERIFICATION',
      public_progress: 'Reported & Verified',
      ai_screening: {
        verdict: 'LIKELY_VALID',
        confidence: 0.89,
        flags: [],
        summary:
          'Adequate image sharpness, specific landmark description, and civic accessibility context. Ready for human moderator approval.',
        mode: 'FALLBACK_HEURISTIC',
      },
      rejection_reason: null,
      upvotes: 0,
      audit_log: [
        {
          timestamp: '2026-12-20T09:12:00.000Z',
          action: 'Report submitted anonymously (EXIF stripped)',
          actor: 'Citizen',
          note: 'Held in private queue pending human verification.',
        },
        {
          timestamp: '2026-12-20T09:12:03.000Z',
          action: 'Automated pre-screening completed',
          actor: 'AI Screener',
          note: 'Advisory verdict: LIKELY_VALID (89% confidence). Human review required.',
        },
      ],
      created_at: '2026-12-20T09:12:00.000Z',
      updated_at: '2026-12-20T09:12:03.000Z',
    }),
    buildSeedReport({
      id: '11111111-1111-4111-8111-000000000007',
      tracking_id: 'CL-2026-RN07',
      title: 'Fix everything asap test 123',
      description:
        'Big urgent problem here nobody doing anything pls fix right now lol test submission.',
      category: 'Damaged Roads',
      severity: 'High',
      locality: 'Fancy Bazaar Vicinity, Guwahati, Assam',
      city: 'Guwahati',
      state: 'Assam',
      exact_lat: 26.1852,
      exact_lng: 91.7416,
      image_data: makeIllustration({
        bgTop: '#FEF2F2',
        bgBottom: '#FEE2E2',
        accent: '#DC2626',
        label: 'Flagged Sample Submission',
        sublabel: 'Guwahati, Assam · Held for rejection & evidence purge demo',
        scene: 'suspicious',
      }),
      exif_stripped: true,
      status: 'PENDING_VERIFICATION',
      public_progress: 'Reported & Verified',
      ai_screening: {
        verdict: 'FLAGGED_SUSPICIOUS',
        confidence: 0.34,
        flags: [
          'Vague or test-like description text',
          'Missing clear physical landmark cue',
          'Possible irrelevant or synthetic image placeholder',
        ],
        summary:
          'Automated pre-screening flagged low civic specificity and potential test spam. Human moderator must verify or reject & purge evidence.',
        mode: 'FALLBACK_HEURISTIC',
      },
      rejection_reason: null,
      upvotes: 0,
      audit_log: [
        {
          timestamp: '2026-12-20T15:08:00.000Z',
          action: 'Report submitted anonymously (EXIF stripped)',
          actor: 'Citizen',
          note: 'Held in private queue pending human verification.',
        },
        {
          timestamp: '2026-12-20T15:08:02.000Z',
          action: 'Automated pre-screening completed',
          actor: 'AI Screener',
          note: 'Advisory verdict: FLAGGED_SUSPICIOUS (34% confidence). Human review required.',
        },
      ],
      created_at: '2026-12-20T15:08:00.000Z',
      updated_at: '2026-12-20T15:08:02.000Z',
    }),
    buildSeedReport({
      id: '11111111-1111-4111-8111-000000000008',
      tracking_id: 'CL-2026-RN08',
      title: 'Roadside waste pile near corner',
      description:
        'Unidentified pile reported near a residential turn. Submission could not be verified from the attached photograph.',
      category: 'Sanitation & Garbage',
      severity: 'Low',
      locality: 'NTB Road Vicinity, Rangia, Assam',
      city: 'Rangia',
      state: 'Assam',
      exact_lat: 26.4348,
      exact_lng: 91.6211,
      image_data: null,
      exif_stripped: true,
      status: 'REJECTED',
      public_progress: 'Reported & Verified',
      ai_screening: {
        verdict: 'NEEDS_REVIEW',
        confidence: 0.42,
        flags: ['Low image sharpness / motion blur'],
        summary:
          'Automated check detected severe blur preventing reliable landmark confirmation.',
        mode: 'FALLBACK_HEURISTIC',
      },
      rejection_reason:
        'Blurry / unidentifiable location — evidence purged per privacy policy',
      upvotes: 0,
      audit_log: [
        {
          timestamp: '2026-12-16T06:55:00.000Z',
          action: 'Report submitted anonymously (EXIF stripped)',
          actor: 'Citizen',
          note: 'Held in private queue pending human verification.',
        },
        {
          timestamp: '2026-12-16T06:55:03.000Z',
          action: 'Automated pre-screening completed',
          actor: 'AI Screener',
          note: 'Advisory verdict: NEEDS_REVIEW (42% confidence).',
        },
        {
          timestamp: '2026-12-16T11:18:00.000Z',
          action: 'Rejected and evidence permanently purged',
          actor: 'Admin Moderator',
          note: 'Blurry / unidentifiable location — evidence purged per privacy policy',
        },
      ],
      created_at: '2026-12-16T06:55:00.000Z',
      updated_at: '2026-12-16T11:18:00.000Z',
    }),
  ];
}
