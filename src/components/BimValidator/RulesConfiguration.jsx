import React from 'react';
import './styles/RulesConfiguration.css';

const RulesConfiguration = ({ isOpen, config, onClose, onCategoryToggle, onRuleToggle, onReset }) => {
    if (!isOpen) return null;

    const categoryEntries = Object.entries(config.categories);
    const ruleEntries = Object.entries(config.rules).sort((a, b) => a[0].localeCompare(b[0]));

    return (
        <div className="rules-config-backdrop" onClick={onClose}>
            <div className="rules-config-panel" onClick={(e) => e.stopPropagation()}>
                <div className="rules-config-header">
                    <div>
                        <h3>Rules Configuration</h3>
                        <p>Enable or disable validation categories and rules.</p>
                    </div>
                    <button className="rules-config-close" onClick={onClose}>✕</button>
                </div>

                <div className="rules-config-section">
                    <h4>Categories</h4>
                    <div className="rules-grid">
                        {categoryEntries.map(([name, enabled]) => (
                            <label key={name} className="rules-item">
                                <input
                                    type="checkbox"
                                    checked={enabled}
                                    onChange={() => onCategoryToggle(name)}
                                />
                                <span>{name}</span>
                            </label>
                        ))}
                    </div>
                </div>

                <div className="rules-config-section">
                    <h4>Rules</h4>
                    <div className="rules-list">
                        {ruleEntries.map(([ruleId, enabled]) => (
                            <label key={ruleId} className="rules-item rules-item-rule">
                                <input
                                    type="checkbox"
                                    checked={enabled}
                                    onChange={() => onRuleToggle(ruleId)}
                                />
                                <span>{ruleId}</span>
                            </label>
                        ))}
                    </div>
                </div>

                <div className="rules-config-footer">
                    <button className="rules-reset" onClick={onReset}>Reset Defaults</button>
                    <button className="rules-done" onClick={onClose}>Done</button>
                </div>
            </div>
        </div>
    );
};

export default RulesConfiguration;
