# BIM Validation Requirements Coverage

Last updated: 2026-03-13

## Core Scope

- Severity model: PASS / FAIL only.
- Supported input formats:
  - IFC (.ifc): Full validation scope.
  - Revit (.rvt): Preflight validation scope (integrity + version + acceptance checks).
- Validation categories:
  - General
  - Geometry
  - Attribute
  - Clash
  - Spatial

## Compliance and Acceptance Criteria

- IFC acceptance requires supported schema plus all enabled rule checks passing.
- Revit acceptance requires valid file integrity and detectable supported version.
- Approval workflow route is:
  - Approved: zero failed rules and zero clashes.
  - Rejected: otherwise.

## Implemented Modules and Workflow

- Authentication / context modules: Login, AuthContext, AdminContext (existing).
- Upload and registration: UploadManagement behavior implemented across upload panel and backend upload APIs.
- One-click automated workflow: Upload -> Validate -> Report -> Route.
- Result and report modules:
  - PASS / FAIL dashboard summary
  - Rule-wise compliance output
  - Issue highlighting and filters
  - Export dialog with Excel/JSON/HTML

## Validation Functions

- Schema/version/integrity:
  - IFC version support check.
  - Revit version support check.
  - File integrity checks for both formats.
- Mandatory attribute presence checks (IFC full scope).
- Geometry validation (IFC full scope):
  - Dimensions
  - Duplicate object detection
- Clash detection (IFC full scope):
  - Cross-discipline intersection detection
  - Severity and pair summaries
- Spatial validation (IFC full scope):
  - Site location
  - CRS evidence
  - Units and scale
  - Coordinate consistency
  - Alignment and positioning

## UI and Dashboard Coverage

- UI layout modules present:
  - TopHeader
  - LeftPanel
  - RightPanel
- Dashboard components present:
  - InfoCard
  - WelcomeBanner
- BIM validation page and rule configuration present:
  - RulesConfiguration
  - BuildingDetails
  - IFCViewer3D / Building3D
  - MapContainer / MapControls

## Performance Notes

- Validation execution is offloaded to worker threads.
- Clash detection uses spatial hashing/grid bucketing to reduce pair checks.
- Upload size limit increased to 200 MB for large models.

## Known Current Boundary

- Native Revit geometry parsing/clash extraction is not implemented in this codebase.
- Revit files are validated in preflight scope; full geometry/clash validation remains IFC-based unless RVT-to-IFC conversion or Revit API extraction is added.
