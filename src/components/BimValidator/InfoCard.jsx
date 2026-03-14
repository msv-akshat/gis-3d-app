import React from 'react';

const InfoCard = ({ label, value, tone = 'default', detail }) => (
    <article className={`bv-stat-card${tone !== 'default' ? ` bv-stat-card--${tone}` : ''}`}>
        <div className="bv-stat-card__label">{label}</div>
        <div className="bv-stat-card__value">{value}</div>
        {detail && <div className="bv-stat-card__sub">{detail}</div>}
    </article>
);

export default InfoCard;