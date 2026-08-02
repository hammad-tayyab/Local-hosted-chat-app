export function Logo() {
  return (
    <div className="logo">
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="2" y="2" width="11" height="11" rx="3" fill="#C4956A" />
        <rect x="15" y="2" width="11" height="11" rx="3" fill="#8B7355" opacity="0.7" />
        <rect x="2" y="15" width="11" height="11" rx="3" fill="#8B7355" opacity="0.5" />
        <rect x="15" y="15" width="11" height="11" rx="3" fill="#C4956A" opacity="0.8" />
      </svg>
      <span className="logo-text">Local Chat</span>
    </div>
  );
}
