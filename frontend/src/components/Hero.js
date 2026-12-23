import React, { useState } from 'react';
import { Mail } from 'lucide-react';
import { trackLead } from '../analytics/trackLead';

const Hero = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [email, setEmail] = useState('');

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Use the API endpoint from window configuration
      const apiUrl = `${window.API_ENDPOINT}/subscribeHandler`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const data = await response.json();

      if (response.ok) {
        trackLead('estimate_form');
        alert('Thank you for subscribing!');
        setEmail('');
      } else {
        throw new Error(data.error || 'Subscription failed');
      }
    } catch (error) {
      alert(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="hero font-['Inter']" aria-label="Introduction">
      <div className="container">
        <h1>Extend Your Cloud Runway - Optimize or Migrate to Lower Cost</h1>
        <p>
          We deliver AI native professional services to reduce your cloud spend by 30%+. We optimize your entire stack or migrate workloads for lower rates or cloud credits - delivering an average 5 - 10× ROI immediately with zero engineering overhead for your team.
        </p>

        <div className="input-form-container">
          <form id="subscriptionForm" className="input-form" onSubmit={handleSubscribe}>
            <div className="input-wrapper">
              <Mail className="email-icon w-5 h-5" />
              <input
                type="email"
                id="subscribeEmail"
                placeholder="Your email..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>
            <button
              type="submit"
              className="subscribe-button"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Subscribing...' : 'Get a Free Cloud Cost Estimate'}
            </button>
          </form>
          <p className="mt-3 text-xs text-white/60">
            See our <a href="/privacy.html" className="underline underline-offset-4">Privacy Policy</a> for how we use your information.
          </p>
        </div>

        <div className="arc-container">
          <img src="./assets/arc-crop.png" alt="Arc decoration" className="arc-image" />
        </div>
      </div>
    </section>
  );
};

export default Hero;
