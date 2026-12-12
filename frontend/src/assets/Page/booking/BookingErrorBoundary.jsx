import React from "react";

export default class BookingErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { crashed: false };
  }

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch(error, info) {
    console.error("[Booking step]", error, info);
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    const { t, onBack, onReload } = this.props;
    return (
      <div className="bk-error-boundary" role="alert">
        <p className="bk-mono">// {t("BOOKING ERROR", "កំហុសការកក់")}</p>
        <h2>{t("Something went wrong on this step", "មានកំហុសកើតឡើងនៅជំហាននេះ")}</h2>
        <div className="bk-error-actions">
          <button type="button" onClick={onBack}>{t("Back to seats", "ត្រឡប់ទៅកៅអី")}</button>
          <button type="button" onClick={onReload}>{t("Reload", "ផ្ទុកឡើងវិញ")}</button>
        </div>
      </div>
    );
  }
}
