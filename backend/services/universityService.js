/**
 * University Knowledge Base & Live Web Retrieval Service
 * Retrieves grounded facts and official URLs for universities (JECRC, IITs, Manipal, DU, etc.)
 * and supplements them with live Wikipedia search/summary retrieval for any institution.
 */

const UNIVERSITY_KB = [
  {
    id: 'jecrc',
    names: ['jecrc', 'jecrc university', 'jaipur engineering college and research centre'],
    officialName: 'JECRC University',
    location: 'Plot No. IS-2036 to IS-2039, Ramchandrapura Industrial Area, Vidhani, Sitapura Extension, Jaipur, Rajasthan 303905, India',
    established: '2012 (part of the JECRC Foundation established in 2000)',
    type: 'Private State University (UGC-recognized, NAAC accredited)',
    officialWebsite: 'https://jecrcuniversity.edu.in',
    admissionsUrl: 'https://jecrcuniversity.edu.in/admissions/',
    coursesUrl: 'https://jecrcuniversity.edu.in/academics/',
    placementsUrl: 'https://jecrcuniversity.edu.in/placements/',
    contactInfo: 'Toll-free / Admissions Helpline & official contact details are published at https://jecrcuniversity.edu.in/contact-us/',
    departmentsAndCourses:
      'Schools include Engineering & Technology (B.Tech CSE, AI & ML, Data Science, Cloud Computing, ECE, Mechanical, Civil; M.Tech), Computer Applications (BCA, MCA), Management (BBA, MBA), Sciences (B.Sc, M.Sc), Design (B.Des), Law (BA LLB, BBA LLB), Humanities & Hospitality.',
    admissionsProcess:
      'Applications are submitted online via the JECRC University Admissions Portal. Admissions consider qualifying board marks and national/entrance test scores (e.g., JEE Main for B.Tech, CAT/MAT/CMAT/XAT for MBA, CLAT for Law, or university merit criteria), followed by counseling/document verification.',
    eligibilityNote:
      'Typical eligibility requires 10+2 with Physics/Mathematics (or relevant stream) for UG programs and a relevant Bachelor degree for PG programs; exact minimum percentage cutoffs depend on the chosen program and intake year.',
    hostelAndFacilities:
      'Provides on-campus separate residential hostels for boys and girls with dining/mess, Wi-Fi-enabled campus, central library, engineering & cloud/AI labs, auditorium, sports complexes, medical aid, and campus shuttle/transport.',
    feeAndPlacementNote:
      'Exact annual tuition, hostel fees, scholarships, and latest placement package statistics vary by program and academic session—refer to the official Admissions & Placements pages rather than guessing unverified figures.'
  },
  {
    id: 'muj',
    names: ['muj', 'manipal university jaipur', 'manipal jaipur'],
    officialName: 'Manipal University Jaipur (MUJ)',
    location: 'Dehmi Kalan, Off Jaipur-Ajmer Expressway, Jaipur, Rajasthan 303007, India',
    established: '2011',
    type: 'Private University (UGC-recognized, NAAC A+)',
    officialWebsite: 'https://jaipur.manipal.edu',
    admissionsUrl: 'https://jaipur.manipal.edu/muj/admission.html',
    departmentsAndCourses:
      'Offers Engineering (B.Tech, M.Tech), Computer Applications (BCA, MCA), Management (BBA, MBA), Architecture, Design, Law, Commerce, Humanities, and Basic Sciences.',
    admissionsProcess:
      'Online application through MUJ Admissions portal using MET (Manipal Entrance Test) / JEE / CAT / merit scores depending on program.',
    hostelAndFacilities:
      'On-campus student hostels (managed with GHS), central library, innovation & maker labs, sports facilities, medical clinic, and Wi-Fi campus.',
    feeAndPlacementNote:
      'Program-wise fees and placement reports are published directly on https://jaipur.manipal.edu.'
  },
  {
    id: 'iitd',
    names: ['iit delhi', 'iitd', 'indian institute of technology delhi'],
    officialName: 'Indian Institute of Technology Delhi (IIT Delhi)',
    location: 'Hauz Khas, New Delhi 110016, India',
    established: '1961 (Institute of National Importance)',
    type: 'Public Technical & Research University',
    officialWebsite: 'https://home.iitd.ac.in',
    admissionsUrl: 'https://home.iitd.ac.in/admissions.php',
    departmentsAndCourses:
      'Offers B.Tech, Dual Degree, M.Tech, M.Sc, MBA, M.Des, and Ph.D. across Computer Science, Electrical, Mechanical, Chemical, Civil, AI, Design, Management, and Humanities.',
    admissionsProcess:
      'B.Tech admissions via JEE Advanced (JoSAA counseling); M.Tech via GATE; M.Sc via JAM; MBA via CAT.',
    hostelAndFacilities:
      '13+ student hostels, Central Library, supercomputing/AI research centers, hospital, sports stadium, and student activity centers.',
    feeAndPlacementNote:
      'Fee structures, fee waivers, and placement statistics are published on https://home.iitd.ac.in.'
  },
  {
    id: 'bits',
    names: ['bits pilani', 'bits', 'birla institute of technology and science'],
    officialName: 'BITS Pilani',
    location: 'Pilani, Rajasthan (with campuses in Goa, Hyderabad, Dubai, and Mumbai)',
    established: '1964',
    type: 'Deemed-to-be University (Institute of Eminence)',
    officialWebsite: 'https://www.bits-pilani.ac.in',
    admissionsUrl: 'https://www.bitsadmission.com',
    departmentsAndCourses:
      'Offers B.E., B.Pharm, M.Sc, M.E., MBA, and Ph.D. across Engineering, Sciences, Pharmacy, Economics, and Management.',
    admissionsProcess:
      'First-degree admissions primarily through BITSAT; higher-degree admissions through BITS HD / GATE / GPAT.',
    hostelAndFacilities:
      'Fully residential campuses with student hostels, central library, Practice School industry internship program, innovation labs, and sports grounds.',
    feeAndPlacementNote:
      'Official semester fees and scholarships are listed at https://www.bitsadmission.com.'
  },
  {
    id: 'vit',
    names: ['vit', 'vit vellore', 'vellore institute of technology'],
    officialName: 'Vellore Institute of Technology (VIT)',
    location: 'Vellore, Tamil Nadu (with campuses in Chennai, AP, and Bhopal)',
    established: '1984',
    type: 'Private Deemed University',
    officialWebsite: 'https://vit.ac.in',
    admissionsUrl: 'https://viteee.vit.ac.in',
    departmentsAndCourses:
      'Offers B.Tech, M.Tech, BCA, MCA, BBA, MBA, Design, Law, and Sciences.',
    admissionsProcess:
      'B.Tech admissions through VITEEE; PG admissions via VITMEE / CAT / XAT / MAT / GATE.',
    hostelAndFacilities:
      'Residential hostels, central library, research centers, sports complexes, and Career Development Centre.',
    feeAndPlacementNote:
      'Category-wise fees and placement reports are published at https://vit.ac.in.'
  },
  {
    id: 'du',
    names: ['delhi university', 'university of delhi', 'du'],
    officialName: 'University of Delhi (DU)',
    location: 'North & South Campus, New Delhi, India',
    established: '1922',
    type: 'Central Public University',
    officialWebsite: 'https://www.du.ac.in',
    admissionsUrl: 'https://admission.uod.ac.in',
    departmentsAndCourses:
      'Offers UG, PG, and doctoral programs across Arts, Commerce, Science, Law, Management, Engineering (B.Tech), and Social Sciences across 90+ affiliated colleges.',
    admissionsProcess:
      'UG and PG admissions primarily through CUET-UG and CUET-PG followed by CSAS portal seat allocation.',
    hostelAndFacilities:
      'Central libraries, college/university hostels, sports complexes, health centers, and research facilities.',
    feeAndPlacementNote:
      'College-specific fee structures are published on https://admission.uod.ac.in.'
  }
];

function findCuratedUniversity(text) {
  const q = String(text || '').toLowerCase();
  return UNIVERSITY_KB.find((u) => u.names.some((alias) => {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(q);
  })) || null;
}

function extractSearchSubject(message, history = []) {
  const direct = findCuratedUniversity(message);
  if (direct) return direct.officialName;

  // Check if message mentions a university/college/institute name directly
  const match = message.match(
    /([A-Z][A-Za-z0-9&.\-]*(?:\s+[A-Z][A-Za-z0-9&.\-]*){0,5}\s+(?:University|Institute|College|IIT|NIT|IIIT|BITS|VIT|SRM|Amity|LPU|JECRC)|(?:University|Institute)\s+of\s+[A-Z][A-Za-z0-9&.\-\s]{2,40})/i
  );
  if (match) return match[0].trim();

  // Check recent history for follow-up context (e.g. "What is its fee structure?")
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const content = String(history[i]?.content || '');
    const fromHist = findCuratedUniversity(content);
    if (fromHist) return fromHist.officialName;
    const histMatch = content.match(
      /([A-Z][A-Za-z0-9&.\-]*(?:\s+[A-Z][A-Za-z0-9&.\-]*){0,5}\s+(?:University|Institute|College|IIT|NIT|IIIT|JECRC))/i
    );
    if (histMatch) return histMatch[0].trim();
  }

  return null;
}

async function fetchWikipediaSummary(topic) {
  if (!topic || process.env.NODE_ENV === 'test') return null;
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      topic
    )}&format=json&srlimit=2`;
    const searchRes = await fetch(searchUrl, {
      headers: { 'User-Agent': 'CampusAssistant/1.0 (Utkarsh Tripathi)' },
      signal: AbortSignal.timeout(3500)
    });
    if (!searchRes.ok) return null;
    const searchJson = await searchRes.json();
    const top = searchJson?.query?.search?.[0];
    if (!top?.title) return null;

    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      top.title
    )}`;
    const sumRes = await fetch(summaryUrl, {
      headers: { 'User-Agent': 'CampusAssistant/1.0 (Utkarsh Tripathi)' },
      signal: AbortSignal.timeout(3500)
    });
    if (!sumRes.ok) {
      return {
        title: top.title,
        extract: String(top.snippet || '').replace(/<[^>]+>/g, ''),
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(top.title.replace(/\s+/g, '_'))}`
      };
    }
    const sumJson = await sumRes.json();
    return {
      title: sumJson.title || top.title,
      extract: sumJson.extract || '',
      url:
        sumJson.content_urls?.desktop?.page ||
        `https://en.wikipedia.org/wiki/${encodeURIComponent(top.title.replace(/\s+/g, '_'))}`
    };
  } catch (err) {
    console.warn(`[UniversityRetrieval] Wikipedia lookup failed for "${topic}": ${err.message}`);
    return null;
  }
}

/**
 * Retrieves grounded university context (curated KB + live Wikipedia retrieval)
 * and returns structured text + source links to ground the AI model.
 */
async function retrieveUniversityContext(message, history = []) {
  const subject = extractSearchSubject(message, history);
  const curated = findCuratedUniversity(subject || message);
  const wiki = subject ? await fetchWikipediaSummary(subject) : null;

  const sources = [];
  const contextParts = [];

  if (curated) {
    sources.push({ label: `${curated.officialName} Official Website`, url: curated.officialWebsite });
    if (curated.admissionsUrl) {
      sources.push({ label: 'Admissions Portal', url: curated.admissionsUrl });
    }
    if (curated.coursesUrl) {
      sources.push({ label: 'Academics & Courses', url: curated.coursesUrl });
    }
    if (curated.placementsUrl) {
      sources.push({ label: 'Placements', url: curated.placementsUrl });
    }

    contextParts.push(
      `[VERIFIED UNIVERSITY PROFILE: ${curated.officialName}]`,
      `Location: ${curated.location}`,
      `Established: ${curated.established}`,
      `Type: ${curated.type}`,
      `Official Website: ${curated.officialWebsite}`,
      `Departments & Courses: ${curated.departmentsAndCourses}`,
      `Admissions Process: ${curated.admissionsProcess}`,
      curated.eligibilityNote ? `Eligibility: ${curated.eligibilityNote}` : '',
      `Hostel & Campus Facilities: ${curated.hostelAndFacilities}`,
      curated.contactInfo ? `Contact: ${curated.contactInfo}` : '',
      `Fees & Placement Policy: ${curated.feeAndPlacementNote}`
    );
  }

  if (wiki && wiki.extract) {
    sources.push({ label: `Wikipedia — ${wiki.title}`, url: wiki.url });
    contextParts.push(
      `[LIVE RETRIEVED REFERENCE (${wiki.title})]`,
      wiki.extract,
      `Source URL: ${wiki.url}`
    );
  }

  return {
    subject,
    contextText: contextParts.filter(Boolean).join('\n'),
    sources
  };
}

module.exports = {
  UNIVERSITY_KB,
  findCuratedUniversity,
  extractSearchSubject,
  retrieveUniversityContext
};
