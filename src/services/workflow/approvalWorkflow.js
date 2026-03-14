export function routeValidationOutcome(validationReport) {
    const failedRules = validationReport?.compliance?.failedRules || 0;
    const failedElements = validationReport?.failed || 0;
    const clashes = validationReport?.clashes || 0;

    const rejected = failedRules > 0 || failedElements > 0 || clashes > 0;
    return {
        routedTo: rejected ? 'Rejected' : 'Approved',
        reason: rejected
            ? 'Model has validation errors, clashes, or failed compliance rules'
            : 'Model passed rule compliance checks',
    };
}
