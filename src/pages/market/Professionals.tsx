import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Skeleton } from '../../ui';
import { stateReady, useDb } from '../../services/api';

export default function Professionals() {
  const db = useDb();
  const [params, setParams] = useSearchParams();
  const urlQuery = params.get('q') || '';
  const [search, setSearch] = useState(urlQuery);

  useEffect(() => setSearch(urlQuery), [urlQuery]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = search.trim();
    const updated = new URLSearchParams();
    if (next) updated.set('q', next);
    setParams(updated, { replace: true });
  };

  const query = urlQuery.trim().toLocaleLowerCase();
  const profiles = db.sellers
    .filter(seller => seller.applicationStatus === 'approved')
    .filter(seller => {
      if (!query) return true;
      const searchable = [seller.studio, seller.name, seller.location, seller.professionalTitle, seller.bio, ...(seller.specializations || [])].join(' ').toLocaleLowerCase();
      return searchable.includes(query);
    });

  if (!stateReady) return <main className="wrap professionals-page"><Skeleton /></main>;

  return <main className="wrap professionals-page">
    <header className="professionals-heading">
      <span className="professionals-eyebrow">VERIFIED PEOPLE FOR YOUR BUILD</span>
      <h1>Find an architect or artisan</h1>
      <p>Explore approved professional profiles, review their experience and specializations, and open a profile to see their work.</p>
    </header>
    <form className="professionals-search" role="search" onSubmit={submit}>

      <input id="professional-search" aria-label="Search professionals" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, specialty, or location" />
      <button className="btn" type="submit">Search professionals</button>
    </form>
    <p className="professionals-count" aria-live="polite">{profiles.length} {profiles.length === 1 ? 'professional' : 'professionals'}{query ? ' found' : ' available'}</p>
    {profiles.length ? <div className="professionals-grid">
      {profiles.map(profile => <Link className="professional-profile-card" to={`/sellers/${encodeURIComponent(profile.slug)}`} key={profile.id}>
        <div className="professional-profile-top">
          <span className="professional-monogram" aria-hidden="true">{(profile.studio || profile.name).slice(0, 1).toLocaleUpperCase()}</span>
          <div className="professional-profile-name">
            <small>{profile.professionalTitle || 'Building professional'}</small>
            <h2>{profile.studio || profile.name}</h2>
            <span>{profile.name}{profile.location ? ` · ${profile.location}` : ''}</span>
          </div>
        </div>
        <span className={`professional-badge ${profile.verified ? 'is-verified' : 'is-admin-approved'}`}>
          {!profile.verified && <svg className="professional-badge-check" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.25 8.25 3 3L12.75 4.75"/></svg>}
          {profile.verified ? 'Verified Badge' : 'Approved by admin'}
        </span>
        <p className="professional-profile-bio">{profile.bio || 'Open this profile to learn more about this professional and view their work.'}</p>
        {!!profile.specializations?.length && <div className="professional-specializations">{profile.specializations.slice(0, 4).map(item => <span key={item}>{item}</span>)}</div>}
        <span className="professional-profile-link">View profile <span aria-hidden="true">↗</span></span>
      </Link>)}
    </div> : <div className="professional-empty">
      <h2>{query ? 'No professionals match that search.' : 'Professional profiles are coming soon.'}</h2>
      <p>{query ? 'Try a different name, specialty, or location.' : 'Please check back as verified building professionals join Guaranteed Impressions.'}</p>
      {query && <button className="btn ghost" type="button" onClick={() => { setSearch(''); setParams({}, { replace: true }); }}>Clear search</button>}
    </div>}
  </main>;
}
