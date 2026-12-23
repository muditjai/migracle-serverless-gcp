import React from 'react';

function Footer() {
  return (
    <footer className="footer font-['Inter']">
      <div className="container">
        <p>&copy; {new Date().getFullYear()} Migracle. All rights reserved.</p>
        <a
          href="/privacy.html"
          className="mt-2 inline-block rounded underline underline-offset-4 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          Privacy Policy
        </a>
      </div>
    </footer>
  );
}

export default Footer;
