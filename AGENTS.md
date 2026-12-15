# Case Builder

## Product and terminology
- A local-first electronics enclosure designer, initially focused on MIDI control surfaces.
- Control surface = upper sloped face; back = wide vertical face; front = narrow vertical face; end caps = printed or wooden left/right closures; bottom plate = removable lower sloped face.
- CRITICAL: symmetric trapezoid. The TOTAL included angle is 10 degrees, split into +5 / -5 degree faces about its centerline. Never interpret this as 10 degrees on each face or a horizontal bottom.
- Rear height defaults to 50 mm and is user adjustable. It is the exterior height at the wide back, not internal clearance. Reject profiles with insufficient front height.
- Wood thickness 6 mm; cap overhang 1.5 mm, configurable to zero. Rounded/chamfered profile corners should match shell and cap. Cosmetic bevel on wood thickness edges is outside MVP CAM.
- Bottom plate recessed flush, four countersunk M3 screws or optional six. Plastic pilot holes 2.5 mm for manual tapping. Four M3 screws per end cap.
- Printer: user-specified Bambu P1S usable 250 x 250 x 250 mm. Shell printed control surface down. Straight 45-degree structural gussets reduce support needs; back cutouts, small horizontal bores and decorative outer edges still require slicer/physical review.
- CNC: stock FoxAlien Masuter spindle/controller; 1/16 inch (1.5875 mm) or 1/8 inch (3.175 mm) flat end mill; double-sided tape initially. Do not silently treat tape programs as clamp-safe.
- Library bundled/global without accounts. User components embedded in project JSON alongside both layouts and manufacturing settings. Local storage plus portable, versioned project JSON.
- User supplies actual component dimensions later; do not represent example cutouts as verified hardware templates.

## Implementation and first-use review
Use user's terminology, literal titles, explicit selected layout scope. Empty editor must explain how to add the first cutout. Inspect rendered pages and flows separately from tests.
Maintain references/decisions.md with assumptions, open questions, and implementation status. Save corrections here before expanding UI navigation.
Use Context7 resolve-library-id then query-docs for current library/API documentation. Keep geometry, CAM, persistence and UI separate; use millimeters throughout. Exports and preview must derive from the same solid geometry. Validate imports and bounds; block manufacturing exports for invalid geometry. Test symmetry, wall thickness, bore alignment, watertightness, cutter compensation, pass depths and modal initialization.

## Workspace and deployment
User-selected repository: joshu017/case_builder. Preserve images in references/images/. Exclude FoxAlien_Masuter_V2.0/ from Git; distilled notes go in references/foxalien_masuter.md.
Follow ~/workers conventions: pnpm, TypeScript, credential-free CI, manual Cloudflare Workers deployment, no account IDs or credentials committed. The Worker serves static assets and a stateless MCP endpoint at /casebuilder/mcp; no database is needed.
Production target: https://joshjacobson.net/casebuilder/ in the Josh@joshjacobson.net account, verified from zone ownership. The user explicitly authorized deployment on 2026-11-07 after Snyk scanning. Keep the account ID in the deployment environment only. Before release run Snyk SCA including dev dependencies and SAST with high severity thresholds; unavailable/failed scans block release. Do not put credentials in GitHub Actions. Local testing does not require deployment approval. Ask for outward-facing push/deploy approval only after the result is reviewable, per ~/workers/AGENTS.md.

## Screw-rail reinforcement and bottom hardware
The earlier broad reinforcement was rejected as bulky, then the user explicitly requested support-oriented geometry and straight 45-degree gussets. Add bed-facing rail gussets and local 8.6 mm-wide bottom-screw gussets measured in control-surface-down print coordinates. Preserve exterior, pilot centers and plate fit. Keep the small junction chamfers where helpful. Validate rear cutouts against the local bottom-screw gusset keepouts as well as the general hardware margin. Do not promise support-free printing for arbitrary rear cutouts or untested materials/settings.
Bottom screws are M3x6 flathead as in the user's photo. Model flush conical heads, not cylindrical button heads. Assumed countersink: 90° included angle, 6.4 mm mouth, 3.4 mm clearance bore, 1.5 mm deep. Actual head dimensions are not supplied; do not claim exact hardware fit. At the default 3 mm plate plus 0.25 mm clearance, nominal thread engagement is 2.75 mm. Flag thicker plates as needing longer screws.

## End-cap exports
Always include BOTH end-cap-left.stl and end-cap-right.stl along with end-cap.nc in the package; no manufacturing-mode toggle. Print caps inner-face down with screw recesses upward, minimum Z=0. Use the same cap solids, thickness, overhang and holes as the assembly/CNC geometry. Thickness remains the existing woodThickness project parameter for compatibility.

## MCP design tools
- The same Worker serves Streamable HTTP at /casebuilder/mcp. Public, stateless, no saved projects or browser localStorage access. Pass complete portable project JSON on every call.
- Reuse model, geometry, CAM and export code; do not create a divergent LLM-only geometry implementation. Serve the same four STLs and cap G-code.
- Geometry uses precompiled Manifold WASM via instantiateWasm. Wrangler defines globalThis.process as undefined so Emscripten does not select its Node filesystem loader in Workers; nodejs_compat supports bundled dependencies.
- Return dimensioned 2D SVG previews honestly labelled as such, not 3D or electronics-clearance checks. Overlapping cutouts are warnings because compound openings may be intentional.
- MCP request limit 256 KiB; 64 shapes per face/component. Rate limit 60 requests per IP per minute per Cloudflare location. No supplied code execution, arbitrary URL fetch, machine control, accounts or persistent artifacts.
- Validate real MCP client initialize/list/call flows and export in workerd before release. scripts/check-mcp.ts accepts a local or production endpoint.

## Interface design system
- Reference: https://wrong.rodeo. Use its metal palette (#D8E1E7 / #EEF3F6 / #C4CFD7), ink #101418, vermilion #F04424, Bricolage Grotesque display and Instrument Sans body typography. Keep technical numeric fields in monospace.
- Compact single-row desktop header: 54 px, buttons ~32 px, no subtitle or visible second-line save text. Preserve accessible save status and hover tooltip.
- New-project case material defaults to a lighter blue-tinged gray #71808A; wood remains walnut. Preserve all saved project colors. UI restyling must not override project material settings.
- Appearance section is expanded by default, exposing plastic color and wood controls.
- Compact layout: navigation 38 px, fields 28 px, tight spacing. All former disclosure sections (including Repeat selection) are permanent sections with headings. Appearance and profile controls use two-column rows. Target the normal editor's full settings at 1366×768; retain scrolling for long selection tools and smaller screens.

## Latest selectors and cap material
- Control surface / Back sidebar selectors use a plain #E1E8ED selected/hover fill, with no red stripe, special icon color, outline or pressed movement.
- Keep Wood dropdown terminology; include plastic alongside walnut/maple/cherry/oak. plastic caps use the current case color and plastic material (no wood texture). woodThickness remains the shared cap-thickness project key; UI label is Cap thickness. Persist and accept plastic through project import and MCP. Both cap STLs and cap G-code remain in every package regardless of appearance choice.

## Editor refinement requirements
- Control surface is shown top-down with front at screen bottom; stored Y still increases front-to-back. Back also displays bottom at screen bottom. Arrow-key nudging follows screen directions; inputs accept arbitrary finite decimals within physical limits, without spinners.
- Geometry status is an overlay between the workspace title and export actions; it must never shift the drawing area.
- Align horizontal = shared Y center; align vertical = shared X center, anchored to first selected object. Distribution spaces centers between extremes. Groups move as units. Center horizontal/vertical uses the whole selection bounds within the current face.
- Drag empty canvas to marquee-select; Shift extends selection. Group/ungroup and repeat preserve independent group instances.
- Rectangle cutouts support sharp, chamfer and fillet corners consistently in editor, solid, SVG/DXF, project and MCP. Assembly plate visibility is preview-only and hides plate screws too.
- Bottom-screw gussets must blend into the circular boss footprint without a projecting square shelf, while retaining a 45-degree bed-facing ramp.
- User approved implementing rectangular internal guides now. Each cutout may carry innerWidth/innerHeight, wall, height and signed offsetX/offsetY relative to its center. Extrude inward from inside face; include in shell STL and portable component/project/MCP data. Guide copies must be independent. Validate aperture inside cavity, protected margins and top/bottom clearance. Physical fit tolerance remains caller-supplied.
- wrong.rodeo deployment is deferred again at user request; joshjacobson.net/casebuilder is the only current release target.
- Latest UI refinement supersedes the three-row layout on Control surface / Back: omit the duplicate workspace heading entirely. SVG/DXF exports sit with Undo/Redo/Fit view at the toolbar's upper right. Geometry status overlays below the toolbar, never reserving space. Assembly/Manufacturing retain their headings.
- Right inspector edits must preserve Tab/Shift+Tab traversal through fields after re-rendering; selecting an option must preserve focus too.
- Default library includes builtin-usb-c-port: nominal 9.4 × 3.6 mm rounded clearance opening, R1.8, no internal guide. Available to new and existing projects; embed a copy on placement so exports stay self-contained. Dimensions are an editable clearance preset, not a universal panel-mount standard.

- Default Behringer-style fader uses the user drawing: 75 × 9 mm body, 60 mm travel (despite request calling it 100 mm), 71 mm M2 mounting pitch. Preset is vertical, grouped slot + two clearance holes, one body fence. Editable allowances: 66 × 3 R1.5 slot, Ø2.2 holes, 9.4 × 75.4 fence cavity, 1 mm wall, 2 mm height. Do not scale drawing to 100 mm or claim verified physical fit.

- Hardware margin applies only to top/bottom on both layouts (default 13 mm); no side hardware margin. Cutouts and guide walls must remain within face width. Draw two dotted horizontal margin lines across the full face, with no vertical inset lines. Keep local rear gusset collision checks.

## Library and plastic cap refinement
- Latest instruction supersedes the fader mounting-hole preset: library fader retains slot and fence only. Filter the two known factory mounting-hole IDs out of embedded library definitions on lookup; preserve already placed layouts. Re-embed the current definition on placement.
- Add 12 mm button: Ø7.2 mm opening, centered 12 × 12 mm INNER fence cavity, 1 mm wall and 2 mm height. Add 20k potentiometer: Ø7.0 mm opening, no fence.
- User confirmed plastic-cap treatment is OUTSIDE edges only, with flat inside mating face. Optional capOuterEdges flag defaults off/absent for compatibility; show only for plastic. Use profile corner style/radius around all four outside perimeter edges; sharp leaves geometry unchanged. Radius must leave 1 mm full-size rim through thickness. Shared preview/STL geometry; cap G-code remains the existing 2.5D profile/recess operation and does not machine the decorative edge treatment, explicitly stated in package README.
- Build and 38 tests pass, including watertight chamfer/fillet caps, symmetric volume, unchanged mating face and portable option. Local browser verified checkbox and chamfered assembly; physical print fit remains untested. Not deployed.

## Pattern operation
- Replaces permanent Repeat selection inspector section with toolbar Pattern button and anchored dropdown-style dialog. Cancel/Escape/outside dismissal makes no project change; Apply inserts copies as one undo step. Disabled without selection. Dialog fields are temporary operation parameters, not shape attributes.
- Rectangular: rows/columns and decimal spacing. Circular: instance count, center X/Y, signed sweep angle. Counts include original; full ±360° excludes duplicate endpoint, partial arcs include both ends. Selection bounding-box center establishes radius. Copies keep their orientation (no rectangle/guide rotation support); group structure and independent guides preserved. Reject invalid counts, zero radius, out-of-range coordinates and >400 total cutouts before mutation.
- Browser verified rectangular Apply/Undo, circular Apply/Undo, Cancel, and rendered dialog. Build and 39 tests pass. Local only pending review.

- Remove redundant Control surface/Back selectors and Project contents label from left sidebar; main tabs alone select the face. Remove Design studio nav label. Left sidebar starts with Cutouts (or Parts), followed by component library; attributes remain right, tools above workspace.
- Keep desktop tabs aligned to the left boundary of the center workspace (after the left sidebar), even without the Design studio label. Small screens retain full-width tabs.
- Toolbar uses icon-only Rectangle/Circle buttons with matching hover titles and accessible names. Use centered SVG geometry with a stronger rectangle outline. Shapes left, alignment/positioning plus Pattern centered in available middle space, history/view/export controls right.
- Operation dialogs open horizontally centered below their triggering button, clamped within the center workspace; reposition on resize. Pattern dialog is compact, with thin-stroke rectangular/circular icon selectors beside its title. Circular mouse icon picks center from canvas without changing selection; Escape cancels picking.
- Pattern operations show provisional dotted copies (including guides) and a small cross at circular center; input and mouse picking update preview without modifying project or geometry. Cancel/Escape/dismiss removes preview. Apply creates real copies in one undo step. Invalid parameters show inline error and disable Apply.
- Circular pattern center cross is directly draggable, with a larger invisible hit area, pointer capture and live X/Y plus preview updates. Clamp center within face. Escape/pointer cancellation restores pre-drag coordinates; Cancel discards the whole operation. Dragging must not move selected cutouts or swallow the next dialog action.
- Circular pattern interaction is always active over the canvas while its dialog is open: crosshair cursor, click sets center, drag cross adjusts center. Keep dialog visible throughout; no hidden picking mode. The mouse button is an instructional affordance. Canvas clicks preserve the dialog and selection. Cancel/Apply remain explicit operations.
- In either pattern mode, the original selected shape/group is draggable with grab/grabbing cursor. Move a temporary cloned selection and recompute preview; do not modify project or geometry until Apply. Apply commits original translation and copies together in one undo step; Cancel restores original positions. Source drag preserves group spacing and guides and takes priority over circular center picking.

- Latest margin request: default top/bottom hardware margin is 11 mm (supersedes 13 mm). Retain adaptive increases for thicker walls/larger profile corners and local rear screw-gusset collision checks; side hardware margins remain zero.

## Slim extrusion review
- Latest user request: default shell wall 1.6 mm, superseding 3 mm and the interim 2 mm. Bottom plate remains 3 mm. Accept 1.6 mm through UI, portable JSON and MCP; preserve saved thickness choices.
- Reduce side rail outer radius from 4.3 to 3.6 mm around unchanged 2.5 mm pilot bores. At equal wall thickness this lifts the 45-degree wall intersection approximately 1 mm; a thinner wall independently changes that intersection. Fully bond rails to thin walls to avoid sealed slivers.
- Bottom screw pad cylinder depth is 4 mm instead of 9 mm; its local rounded 45-degree support and rear keepout follow the shorter pad. Shared side rails can extend beyond the pad itself.
- User approved the rendered profile and deployment; see references/release-2026-11-08.md. Physical rigidity/printability remains unvalidated. Internal guides may help rigidity, but depend on the user's layout.

- Latest default thickness decision: shell wall 2 mm AND bottom plate 2 mm, superseding the 1.6 mm shell / 3 mm plate defaults. Preserve explicitly saved project thicknesses and the supported 1.6 mm shell minimum.

- Bottom-plate STL print orientation: flat inner face on the bed, external flathead countersinks facing UP, minimum Z=0. This changes export orientation only; assembly geometry stays unchanged.

- Flush bottom fit: preserve the recessed plate and rim. Seat the inner plate face exactly one plate thickness from the outside bottom plane, removing the old 0.25 mm axial gap. Retain 0.25 mm lateral clearance. At the 2 mm default, M3x6 nominal boss engagement is 4 mm.

- Superseding flush-fit instruction: remove the entire perimeter rim from the extrusion. Shell walls terminate in the same plane as bottom screw-pad seating faces. The bottom plate covers the trimmed walls and follows the exterior profile/corner treatment, retaining X clearance to end caps. Plate STL remains countersinks-up.

- Remove the residual notch at bottom rail crowns: extend their wall-to-rail seating lands to the exact plate plane, continuous along the extrusion between local screw pads. Keep the rim removed and plate STL countersinks-up.

- Export ZIP organization: project.json and README.txt at root; SVG/DXF in 2d/; all four STL parts in stl/; CNC .nc G-code in gcode/. These are CNC programs, not PCB Gerbers. Applies to browser and MCP packages.

- Latest correction supersedes full-profile bottom plate/rim removal: bottom plate is a plain rectangular prism with countersunk screw holes only. Keep ALL exterior profile chamfer/fillet on extrusion. Inset the plate/pocket beyond the exterior corner tangency so seam is on flat bottom face; preserve flush outer face, direct seating contact, lateral clearance and continuous rail lands. Screw pad positions follow the pocket insets.

- Latest default thickness request: restore BOTH shell wall and bottom plate defaults to 3 mm. Preserve saved project thicknesses, rectangular inset plate, extrusion-owned exterior chamfers, and countersinks-up STL orientation.

## Component outline mounting depth and optional fence
- Distance from face is measured inward from the OUTSIDE face, independent of shell thickness. Omit it for no mounting-surface operation; below wall thickness cuts a pocket, above wall thickness adds a platform. Preserve the through cutout through the full resulting material.
- Outline defaults to the legacy fence's inner rectangle; support circle and arbitrary simple polygon with 3–128 points in mm relative to the offset outline center. Fence follows the outline and is independently optional. Polygon holes/self-crossings are not supported. Future joystick screw posts are deferred.
- With a mounting depth specified, fence top is max(shell wall, distance from face) + 2 mm from the outside face. Legacy guide-only projects retain their saved heights. New 12 mm button preset has distanceFromFace 1.6 mm. Existing placed parts keep saved specifications.
- Permit 1 mm shell thickness to support the user's 1 mm wall / 1.6 mm mounting-distance example; default wall and plate remain 3 mm.

## Joystick preset
- User supplied 41.50 × 35.00 mm module PCB drawing: mounting holes Ø3.2, centers 2.5 mm from edges (36.5 × 30 pitch). Interpret joystick center as X=5.6+21/2=16.1, Y=3.7+25.67/2=16.535 from top (18.465 from bottom). Preserve off-center location.
- User accepted prototype assumptions: Ø22.8 minimum face aperture, PCB mounting surface 16 mm inward from OUTSIDE face; four Ø6 posts with Ø2.5 blind tap pilots 6 mm deep. No fence/platform. Physical fit remains unverified; drawings may describe different joystick variants.
- Posts are disconnected outline islands attached to the shell. Store relative X/Y, diameter, bore and boreDepth in guide.outline.posts; distanceFromFace controls their end plane. Keep pilot floors closed (at least 0.8 mm from outside). UI, MCP, project JSON and STL share this geometry.

## Component rotation
- Selection panel has Rotation (degrees), accepting decimal angles. Positive = counterclockwise in the face view; toolbar rotate left/right 90° sits with positioning tools. A selected group or multi-selection rotates rigidly about the center of its combined cutout bounds, never each item in place. Single items rotate about their own center. Multi-selection angle uses first selected item as reference and preserves relative angles.
- Shape rotation defaults to zero for legacy projects; X/Y remain unrotated anchor coordinates and width/height remain local dimensions. Rotate cutouts plus their offsets, outline, fence and posts together. Use transformed bounds for alignment, margins and marquee. Shared coordinates drive CAD, SVG/DXF, preview, patterns and portable/MCP projects. Circular pattern preserves existing orientation, as before.

## Bottom screws in continuous rails
- Latest user correction removes discrete bottom-plate cylindrical bosses AND their local gussets. Keep the existing continuous sideways screw rails/seating lands; subtract bottom pilot holes directly into them. No added material localized at bottom screw stations. Preserve plate shape, countersinks, and aligned screw centers.
- Remove obsolete rear-panel local boss/gusset keepouts; retain top/bottom hardware margins and enclosure clearance checks. Supersedes earlier local boss reinforcement requirements.

## Component opening edge treatment
- User clarified “case height” means extrusion wall thickness, not rear height. Each cutout optionally has edgeTreatment style none/chamfer/fillet and side internal/external. Chamfers are 45 degrees; treatment depth and fillet radius follow enclosure.wall. Internal widens toward the inside face; external toward the outside; nominal opening remains at opposite face.
- Joystick library preset defaults to internal fillet. Existing placed project geometry stays as saved; selecting Opening edge / Edge side applies it to older placements. Library copies without the new field receive the new default on future placement; explicit none remains none.
- Apply shared solid relief to rotated circular/rectangular openings on both control and back faces. Check enlarged opening against face edges/hardware margins. SVG/DXF retain nominal through-opening contours; 3D relief is in STL. Existing mounting-depth pockets/platforms combine with the wall-relative relief.

## 128×32 OLED
- User drawing is the bare 0.91-inch display: glass/body 30 × 11.5 mm (±0.2), VA 24.384 × 7.584, AA 22.384 × 5.584. Use VA for nominal opening; external 45° chamfer follows wall thickness. Rectangular inner fence is nominal 30 × 11.5, 1 mm wall, 2 mm height, enabled. Offsets from opening center: X +1.708, Y −0.858 (Y up). No mounting-depth assumption from 1.26 mm glass thickness.
- Tail reaches 40.5 mm overall; it is not included in the rectangular body fence. Actual tail routing and fit clearance remain physical assembly checks. No PCB mounting hole pattern is shown or inferred.

## Alignment reference
- Align/distribute/panel-center use nominal cutout centers, excluding fences, outlines, screw posts and chamfer mouths. Groups use combined cutout bounds and move rigidly; first selected unit anchors alignment. The OLED's offset fence must remain offset after alignment.

## Fillet curvature clarification
- User explicitly means CONCAVE IN THE PLASTIC: a hollow seat around the spherical joystick, not a convex plastic lip. Preserve the local reversed profile: depth=r*(1-cos(theta)), outward opening spread=r*sin(theta). Earlier assistant terminology calling this “convex” was incorrect. Do not flip it back based on that label. Same chosen face and opening endpoint dimensions; radius remains wall thickness, not a measured spherical mating radius.

## Project naming and stable library order
- Header project name is visibly editable: persistent Project name label, outlined field, pencil icon; commit on blur/Enter and before save/export. Keep header compact.
- Shared projectFileStem sanitizes download names: spaces/whitespace → underscores; remove Windows/macOS/POSIX illegal characters and controls; strip trailing periods; protect Windows device names; preserve Unicode. Empty sanitized result → case_builder.
- Save project downloads <stem>.json. Export downloads <stem>.zip with all entries beneath <stem>/, retaining project.json, README.txt, 2d/, stl/, gcode/ inside. MCP returns matching filename/URI and archive layout. Project display name stays unchanged by filename sanitization.
- Built-in library items keep default catalog order whether embedded in the project or not. Saved built-in definitions override contents without changing position. Custom components follow in saved order. Placement must not reorder library items.

- Assembly includes a bottom-right Show/Hide end caps toggle, independent of plate and exploded view. Hide both caps and their screw heads in preview only; exports remain complete.

## Compact extrusion refinement — 2026-11-09
- Move all end-cap pilot centers from max(6, wall+3, radius+3) to max(5.5, wall+2.5, radius+2.5). End-cap holes and CAM follow the shared centers.
- Upper rail radius is 3.0 mm, with a full vertical web to the control face to eliminate the long internal groove. Reduce wall-junction chamfers to 0.6 mm; retain 45-degree print gussets.
- Lower rail radius is 3.9 mm: its shifted center still reduces inward extent from the previous 9.6 mm to 9.4 mm at defaults. Extra lower material is needed to retain the perpendicular bottom-pilot thread ring after widening the flat bottom land. No discrete bosses.
- Bottom plate remains rectangular. Pocket begins at least 1.5 mm beyond exterior corner tangency, or wall thickness if larger; bottom screws sit 3.75 mm inward of the pocket boundary. This changes plate and cap hole locations, so export all matching parts together.
- Replace fixed 22 mm minimum front height with actual screw-center separation plus upper/lower rail radii and 1 mm clearance (18.9 mm default). Preserve the user's chosen angle; never silently flatten cases. At depth 110 mm, tested rear-height/total-angle pairs: 20/0, 25/3, 30/5, 40/10, 50/10. Tall component guides may still conflict with the plate.
- Review is local, not deployed. Physical screw strength and printer fit remain untested.

- Plate-edge gap correction: fill continuous bottom-frame lands outside the plate pocket from the exterior bottom plane to the seating web, then clip to the exterior profile. Seating webs alone left a longitudinal slot beside inset plates, especially with larger corner radii. Preserve the rectangular plate and 0.25 mm fit clearance. User confirmed the local assembly looks correct; 59 tests and build pass.

- Further corner shift: move end-cap pilot centers 1 mm diagonally outward (sqrt(0.5) mm per profile axis). Upper rails follow; lower rail footprints stay put to retain perpendicular bottom threads. Clamp lower pilot normal distance to plate thickness + 2 mm (0.75 mm material beyond pilot radius). The user's 4 mm fillet / zero-overhang case takes the full move at all four corners. Cap recesses and CAM follow shared centers. Top webs are omitted when the rail center is already inside the control-face wall. Verified cap recess rims, seating clearance, connected solids and print facets; 60 tests/build pass. Local review only.

## Rounded bottom-pilot collars — 2026-11-09
- User requested small rounded additions around the vertical bottom-plate pilot holes, superseding the earlier no-local-boss requirement. Use 2.25 mm radius around 1.25 mm radius pilots (1 mm radial material); retain continuous rails and the rectangular plate.
- Latest clarification: extend the round only through the full 45-degree gusset, not to the control surface. Trim the collar directly to the existing gusset's print-oriented 45-degree plane. Do not stop at an arbitrary short collar height or add a full-height rib.
- Extend each bore through this roof, with a small cutter overlap to avoid coplanar Boolean fragments; stop it at the gusset roof rather than drilling toward the control surface. Clip reinforcement to the exterior profile. Assembly and STL share the same solid.

- Collar verification: 61 tests and build pass. At extreme angles lift the roof only enough to retain a 1 mm-high rim at the inward collar edge; no change to the nominal profile example. Rounded-gusset CAD close-up: output/rounded-gusset-review.svg / .png. Not deployed.

## Slim continuous gussets and separate bottom bosses — 2026-11-09
- User confirmed 1.5 mm means material beyond the sideways Ø2.5 mm bore. Continuous rail radius is now 2.75 mm, centered on the actual end-cap screw centers; 45-degree gussets are tangent to that envelope.
- Preserve the former lower 3.9 mm-radius support geometry only as a reference for each local bottom boss roof. Add a narrow 4.5 mm-wide web from the wall to the round Ø4.5 mm boss, ending in its circular footprint. Thus local bosses retain the previous 45-degree starting position while the rest of the extrusion is slimmer.
- Sideways and bottom screw locations, plate/cap geometry, and existing project layouts stay unchanged in this refinement. Shared solid geometry drives assembly/STLs. Height validation follows the slimmer rails.
- Verified the user's 31-cutout project from 127.0.0.1:5173: assembly renders and all four exported-model parts are connected valid solids. Local only; no deployment. Review image: output/slim-gusset-review.png.

## Back exclusions, cutout resizing, and rotated movement — 2026-11-09
- Back editor dotted exclusions include the rear bottom screw bosses. Project each boss's shared 45-degree roof at the inner back wall into a 4.5 mm-wide region; show the portion above the normal hardware margin. Four/six screw settings produce two/three rear zones. Back cutouts, edge treatments and guide bounds are checked against these regions. These are conservative projections, not an electronics-body collision simulation.
- User explicitly limited corner resizing to standalone rectangle/circle cutouts, not library components. Show four handles only for a single ungrouped cutout without componentId. Resize in local rotated axes with opposite corner fixed; circles remain circular, rectangle corner radius stays unchanged and limits minimum dimensions. Guides are not scaled. Drag is provisional until pointer-up; Escape/pointer cancellation cancels; apply is one undo step.
- New library placements carry optional componentId through JSON, MCP, copies and patterns so ungrouping does not enable corner scaling for those components. Existing grouped component instances remain protected.
- Stored X/Y are unrotated anchors and may be negative for valid rotated cutouts. JSON/MCP/inspector allow -1000..1000; actual rotated bounds continue to determine face/margin validity. Dragging, pattern-source dragging and arrow nudging use visible cutout bounds rather than unrotated anchors. Alignment also validates rotated bounds.
- Verified the user's horizontal rear fader can nudge from anchor Y=0 to Y=-1, clearing the guide-margin error; undone afterward to preserve the test layout. Browser confirmed resize handles on the standalone rectangle and boss outlines; resize math has unit coverage (pointer-drag gesture not separately automated). 64 tests and build pass. Local only.

## External rear view — 2026-11-09
- Back editor is viewed from outside the case, looking toward its front. Reflect displayed X as caseWidth - modelX; control-surface view stays unchanged. Preserve saved model coordinates and physical solids.
- Mirror cutouts, mounting outlines/posts, boss exclusions, resize handles, marquee and pattern previews together; keep text readable. Pointer positions invert the same mapping. Horizontal arrow nudges, left/right rotation buttons, rectangular X pitch and circular sweep direction follow screen orientation.
- Rear SVG/DXF exports use the same external view. Inspector coordinates and project/MCP values retain the existing model coordinate convention.
- Browser verified the asymmetric user layout is reflected and ArrowRight moves right; test move undone. Local only.

- Rear rectangular-pattern regression: positive UI column pitch maps to negative model X. patternCopies accepts finite signed nonzero spacing; the UI still requires positive pitch magnitudes. Verified 4 columns / 1 row / 15 mm pitch in the user project: three previews advance right, no validation error, Apply enabled. Canceled preview without changing the layout.

## Geometry-based corner and enclosure limits — 2026-11-09
- Removed the 5 mm / wall+1 profile-corner cap. UI uses a dimension-derived bound that prevents corner overlap and reserves bottom-plate screw-seat space; JSON/MCP accept profile radii up to the general 1000 mm numeric range, with geometry validation determining feasibility. softened() no longer silently truncates valid corner treatments to one-third edge length.
- Before drilling cutouts, verify the modeled perimeter retains a 0.8 mm shell skin outside the plate pocket. Check at least 0.75 mm material around sideways pilots and end-cap recesses. Report the specific failure. Existing cap-thickness/rim constraint still applies to outside cap bevels. Larger tested examples: 3 mm wall with 8 mm chamfer or 10 mm fillet at 70 mm rear height.
- Display live minimum rear height and maximum total angle below the fields. Limits include rail spacing, profile corner tangency, rear cutouts and mounting-guide clearance. Angle limit is solved against the current height. Invalid entries restore the last accepted field value and explain the bound. Do not leave an old assembly visible when geometry validation fails.
- Browser checked user's current 30 mm height / 5° project: limits 29.30 mm minimum height and 6.19° maximum angle; rejected 28 mm and 8° and restored original values. 69 tests and build pass; no deployment.

## Actionable enclosure limit errors — 2026-11-09
- User requires consistent red notices at the top of the work area, with a “Use <value>” button inside the notice. Height, angle and corner-size input rejections must not use the general bottom toast. Keep notices overlaid so the workspace does not move.
- Calculate usable corner limits with actual uncut profile geometry (shell skin, pilot and cap rims), cache by enclosure settings, and display the maximum beside Corner size. Layout cutouts are excluded from this particular probe. Invalid loaded corner settings get an explicit maximum and repair button.
- Reject invalid enclosure edits before saving; restore the previous field value and retain the valid assembly. Repair buttons make one undoable change. If another corner adjustment is required first, show that dependency with its own repair button. Clear edit errors after an accepted edit.
- Verified locally: 6 mm corner rejected with “Use 5.98 mm”, button applies successfully; restored user's 4 mm setting afterward. 40 mm rear height rejected with “Use 47.05 mm”, original 60 mm retained. 70 geometry/layout/MCP tests pass; production build passes. No deployment.

- Project-name header: show only the editable field and pencil; no visible “Project name” label or saved-status dot. Keep the input accessible name and surface local-save failures.

- Dependent limit repairs retain the pending enclosure edit. If a minimum-height repair requires a smaller corner, accepting that second correction applies both values atomically after model/solid validation; one undo restores both. Browser verified 20 mm attempt → 46.83 mm height + 3.78 mm corner, valid assembly/export, then undone to 60 / 3.89.
- Remove “Size from control layout” and its helper text from the inspector. Width/depth are explicit in all tabs. Sizing is explicit throughout the model and MCP; no automatic-sizing compatibility path.

- Automatic sizing and its padding parameter are removed entirely: project types/defaults/parser, geometry, MCP schema, and browser import/load. No conversion or compatibility logic. Width/depth are the sole footprint inputs.

## Editable conflicts and insertion clearances — 2026-11-09
- Supersedes hard layout-dependent height/angle/corner input constraints: allow geometrically invalid intermediate edits within numeric input ranges. Show a current diagnostic preview, never a stale valid solid. Structural minimum height is advisory and recalculates from the current angle immediately; component placement does not raise that structural figure.
- Rear-height edits translate all rear cutouts by the height delta, retaining their distance from the top, relative group placement and guide offsets. Imports/new projects and undo restore their own stored coordinates instead.
- Associate conflicts with shape IDs, not names. Highlight affected cutouts and guide outlines red in both face editor and Assembly. Top notice includes Select actions. Invalid layout features are omitted from the diagnostic solid and represented by red outline overlays, explicitly explained in the notice. If the enclosure itself cannot build, show its requested outer profile as a red wireframe.
- Manufacturing package export and CAM preview remain blocked on any design error. Diagnostic solids must never be exported. Strict geometry validation remains in buildAssembly and MCP.
- Fences may overlap and merge. Insertion footprints (the inner 12 mm square for the button) may touch but not overlap. Compare rotated insertion outlines on the same face, excluding fence thickness; flag both components on overlap. Separate post footprints remain separate. This is a same-face insertion-footprint check, not general electronics-body collision detection across faces.
- Verified 73 tests and build; browser checked angle 6→8 immediately changes structural minimum 29.18→33.03 mm, red rear-port conflict in Assembly/editor, Select navigation, disabled package export, and rear-height +1 moving rear Y +1. Temporary rear port removed with undo. Not deployed.
- User proposed replacing continuous screw rails with local end supports and local middle bosses for six-screw cases. Discussed only; not implemented. Keep 45-degree print gussets and wall attachment; local supports alone do not eliminate minimum clearance required at the end-cap screw locations.

## Local end supports and equal chamfer clearance — 2026-11-09
- Replace full-width screw cylinders/webs/gussets with 16.25 mm supports at both extrusion ends (outer bottom screw X=14 mm plus 2.25 mm boss radius). Six-screw option keeps the middle pair as local wall-connected bosses, with the existing 45-degree roofs. End-cap bore depth, bottom plate and hole positions are retained except the explicit end-cap center adjustment below.
- Preserve nominal shell thickness around exterior corners independently of the rails. Keep the rectangular bottom pocket open; retain a narrow continuous printable plate-edge return to close the seam, not a continuous screw rail. Return construction must not leave enclosed wedges or unsupported flat undersides. Tests cover connected solids and print-oriented facets.
- For chamfer profiles, match actual perpendicular screw-center clearance to the chamfer at all four corners. Prefer the smaller existing clearance, increasing the shared value only if pilot/head rims or the bottom seat require it. Constrain placement against the exterior polygon and plate seat. Sharp/fillet placement unchanged. Cap holes and CAM follow the shared screw centers; re-export matching caps and shell together.
- The former 2.82 mm corner maximum arose when the removed rails had supplied missing material behind exterior corners. Shell corner material is now independent; user's 30 mm / 6 degree / 2 mm wall case builds at 4 mm chamfer. Latest UI calculated maximum 4.42 mm and structural minimum 29.01 mm at the inspected settings.
- Verified 75 tests, build, and browser geometry/export availability. Test 4/6 screw variants, end support termination, retained middle-boss material, matching zero-overhang chamfer clearances at 0/6/10/30 degrees, connected solids and print gussets. CAD review: output/local-support-review.png. No deployment or physical print test. Existing editor hardware-margin rules remain conservative; local support geometry can be refined separately as requested.

## SpaceMouse in Assembly

### Set up a fresh checkout

The public repo contains the working integration. A downstream agent can enable it without the LP616 simulator checkout. Use the official 3DxWare browser service. Keep the SDK optional so mouse and trackpad navigation, builds and tests work on a clean checkout.

1. Check for `public/vendor/3dconnexion/3dconnexion.module.min.js` first. Reuse an existing authorized installation. If missing, locate the processed ES module in the user's licensed SDK or get the 3DxWare SDK containing 3DconnexionJS from the [3Dconnexion Software Developer Program](https://3dconnexion.com/us/software-developer-program/). Tested with 4.0.6 r22071. If access requires a user sign-in or license acceptance, ask the user to complete that step. The [3DxWare driver](https://3dconnexion.com/us/drivers/) runs on the machine connected to the device and is separate from the browser module.
2. From the repo root, set `SDK_MODULE` to the full path of the supplied module and run the following in a clean checkout.

   ```sh
   test -s "$SDK_MODULE" &&
     mkdir -p public/vendor/3dconnexion &&
     cp "$SDK_MODULE" public/vendor/3dconnexion/3dconnexion.module.min.js
   git check-ignore -v public/vendor/3dconnexion/3dconnexion.module.min.js
   git ls-files -- public/vendor/3dconnexion/
   ```

3. Keep the SDK license and accompanying notices in that ignored directory. Confirm the ignore rule matches and the tracked file list is empty. Never commit the SDK or force-add vendor files. Preserve the README attribution and third-party notices. Vite copies ignored public files into `dist/`. Review [redistribution terms](README.md#license-and-redistribution) before publishing. For a public SDK-free build, use a clean checkout and confirm `dist/vendor/3dconnexion/` is absent.
4. Start 3DxWare and run `pnpm dev`. In Assembly click **Connect SpaceMouse**, allow local-network access if prompted and check the tooltip. For a module load failure, check the served file is JavaScript rather than an HTML fallback. For a connection timeout after the module loads, check driver status and browser permissions.

### Reuse and verify the integration

- `src/spacemouse.ts` owns the SDK adapter, camera transforms and connection lifecycle. `src/preview.ts` injects the dynamic loader for the named `_3Dconnexion` export using `import.meta.env.BASE_URL` so both localhost and `/casebuilder/` work. It passes the canvas, camera, orbit target and model bounds and calls `spaceMouse.update(now)` each frame. `src/main.ts` wires the Assembly button, status, focus and page cleanup.
- Run `pnpm exec tsx --test tests/spacemouse.test.ts` for camera and mock driver checks and `pnpm build` for the app. With hardware, verify pan, zoom, rotation, pause on Back, resume on Assembly, disconnect and return to mouse orbit. Report hardware checks separately from mock tests.
- One Connect/Disconnect SpaceMouse button in Assembly's bottom controls, with connection/error status in the tooltip. A pending connection can be canceled. No auto-connect or saved permission settings.
- Camera-only six-axis poses use Three's right-handed matrixWorld directly (unlike LP616's reflected renderer), millimeter-to-meter scale .001, Z-up coordinate system and current view frustum/model bounds. Validate rigid finite matrices and reject malformed poses. Preserve orbit distance and camera roll; avoid the animation-loop OrbitControls update while connected so it cannot overwrite driver orientation. Reset view restores Z-up.
- Explicit focus gating: Assembly + visible page + focused browser window. Inspector focus does not pause navigation. Pause in other tabs and outside the window; clean up SDK on disconnect/pagehide. Driver frame requests are serialized with connection/response timeouts and generation guards for stale callbacks.

## Assembly appearance

- Plastic appearance in Assembly shows thin dark seam markers at the two cap/shell contact perimeters. Markers follow the actual softened exterior profile, use depth testing, and disappear with hidden caps or exploded view. With the plate hidden, omit the bottom opening segment. Preview-only geometry; exported CAD/STL/CAM are unchanged.

- Plastic cap seam refinement: use flat shadow strips, not round raised markers, at approximately 0.107 mm total width (one-third of the original 0.32 mm marker). Dark center with soft edges gives a recessed appearance. This is a visual joint treatment only, not an exported groove.

- Restored a continuous 45-degree plate shelf along both long edges between local bosses. Its tip is 2 mm inside the actual plate edge (pocket inset + 0.25 mm fit clearance + 2 mm support). Seat is at the plate inner plane; shelf reaches exactly 2 mm in the plate coordinate system. Local end rails and 4/6 local boss arrangements remain. Verified 79 tests/build, including middle-span bearing contact, no material beyond the 2 mm shelf near the seat, no shell/plate collision, connected solids and print-oriented slopes. Local only. Review: output/plate-shelf-review.png.

- OLED preset updated from user measurements: insertion outline 38.8 × 12.9 mm; window 26 × 10 mm, top-left inset 6 mm from left and 1.5 mm down from top. In Y-up coordinates window local (6,1.4), guide center offset (+0.4,+0.05). Retain 1 mm fence, 2 mm fence height and external 45° chamfer. Catalog uses current OLED preset even if project bundles an older template; already-placed cutouts are not rewritten.

- Joystick preset correction confirmed by user: post centers form a 20 mm-wide × 26.5 mm-tall rectangle. Window center is 13 mm from its left post-center line and 16.5 mm below its top post-center line. Keep Ø22.8 window/internal fillet, Ø6 posts, Ø2.5 blind pilots 6 mm deep, 16 mm distance from face, and no fence. In Y-up coordinates window local (1.6,-1.4), post offsets relative to window center (-13,-10), (7,-10), (-13,16.5), (7,16.5). Current catalog overrides bundled old joystick templates; existing placed instances are unchanged.

- Joystick offset correction: swap the confirmed window-center distances to 16.5 mm from the left post-center line and 13 mm below the top post-center line, keeping 20 × 26.5 mm post pitch. Window local (5.1,2.1); post offsets (-16.5,-13.5), (3.5,-13.5), (-16.5,13), (3.5,13). Supersedes the preceding joystick offsets.

- 20k potentiometer preset: Ø7.2 mm window, centered 12 × 10 mm rectangular insertion outline and enabled fence (1 mm wall, 2 mm height). No distance from face specified. Current catalog overrides bundled older potentiometer templates; existing placed instances remain unchanged.

- Pending joystick offset clarification: trial of 17 mm below top post-center edge with X=16.5 causes a disconnected post in CAD tests. Reverted trial; determine whether user instead means X=17 with Y=13.

- Joystick correction: offsets reference the 27 × 34 mm PCB, not post-center edges. Window center is 13 mm from PCB left and 16.5 mm below PCB top. Assume 20 × 26.5 mm post pattern centered in PCB (3.5 / 3.75 mm edge insets). Guide reference 27 × 34, offset (+0.5,-0.5) relative to window; four posts at ±10, ±13.25 relative to reference center. No fence or rectangular solid added; retain post outline and Ø22.8 opening. Supersedes earlier offset interpretations.

- Control surface and Back perimeter edges/corners support drag resizing. Hover highlights and directional resize cursors; live dashed outline/dimensions, fixed view during drag, Escape/cancel restores, release commits one undo step. Control surface vertical drag converts sloped face distance to case depth; Back vertical drag adjusts rear height; horizontal drag adjusts shared width. Existing dimension-edit placement behavior retained (no component scaling; rear cutouts remain anchored to top on height change). Pattern tool temporarily disables perimeter resizing. Numeric bounds match inspector; geometry conflicts remain editable and highlighted.

- Conflict styling must not mask selection: invalid cutouts retain red outlines, but use neutral gray fill/thin stroke when unselected and peach fill/thicker stroke only when selected. Clearing selection must visibly clear selected fill even while conflict persists.

- End caps have independent capEdge/capRadius, linked by default with “Same as case edge profile” (capSameAsCase missing/true). Unlink seeds current case values, relink preserves independent choices. Separate settings control cap perimeter and optional plastic outside-edge treatment, shared by preview/STL/CAM perimeter; screw centers remain tied to case. No extra wood edge machining operation.

- Hardware margins now derive from continuous wall/corner and 2 mm plate-shelf geometry plus 0.5 mm clearance. Separate top/bottom values per face replace blanket 11 mm. At default wall/plate=3, angle=10°, radius=2: control 3.51 mm both edges; Back top 3.77, bottom 7.71 mm. Local 16.25 mm end-rail projections and bottom-boss boxes remain exclusion zones; editor and validation share them. Uses shared 45° rail-gusset construction, not a second geometric approximation. Guides retain depth-based collision checks.

- Exclusion-zone appearance: continuous margin bands and local screw-support boxes use muted reddish-gray tint (#bd9181 at 18% opacity) behind cutouts, retaining dotted boundaries and non-interactive overlays.

- Empty Control surface/Back canvases have no “Add a shape” message; retain the field, edge labels and exclusion outlines. Exclusion shading is a geometric union with dotted perimeter only, no overlapping internal boundaries.

- Correction: independent capEdge/capRadius apply ONLY to four outward-facing plastic cap edges; the mating/perimeter profile always follows case edge/radius plus overhang. Removed capOuterEdges from UI/model/parser/MCP. Positive size with chamfer/fillet enables treatment automatically; zero disables. Same-as-case checkbox remains to link treatment style/size. Supersedes independent cap-perimeter behavior.

- Assembly footer groups SpaceMouse immediately before “Drag to rotate · Scroll to zoom” on the left, with exploded/plate/end-cap/reset controls grouped on the right.

- Joystick library posts reduced from Ø6 to Ø5, retaining positions and Ø2.5 blind pilots. Optional post.flatWall clips the side facing cutout center; preset 0.5 mm material from pilot edge to flat. Shared clipped outline drives solids, editor, conflicts, rotation, and portable/MCP data. Existing placed components are not silently rewritten.

- User explicitly approved cutting the closest joystick post flat 1 mm deeper, opening that pilot side. Closest preset post is (-10,+13.25) relative to PCB reference center; flatWall=-0.5 places flat 0.75 mm from pilot center. Other three remain flatWall=+0.5, flat at 1.75 mm. Post centers, Ø5 diameters, pilot depths unchanged.

- ZIP security decision: keep project imports JSON-only; do not introduce ZIP/3MF or other archive intake using vulnerable fflate unzipSync (SNYK-JS-FFLATE-22392372). This is a restriction while the affected reader remains, not a permanent prohibition after a reviewed replacement/fix. Any future archive importer must bound entry count, per-entry and total expanded bytes, reject unsafe paths, and enforce limits during decompression. Current production writes ZIPs only; tests/smoke checks read self-generated packages. fflate also arrives transitively through manifold-3d (optional 3MF helpers) and @types/three; replacing direct export usage alone does not remove the SCA finding. Evaluate zip.js as replacement; no ignore approved or applied.

- User approved a temporary exception for SNYK-JS-FFLATE-22392372 on 2026-11-10, expiring 2026-12-10. See references/security-exceptions.md and .snyk. JSON-only imports remain mandatory; reassess before ZIP/3MF intake or new archive-reading usage. All other security findings retain normal release gates.

- Local trial requested: end-cap pilot depth 8→11 mm; outer bottom-screw centers 14→10 mm from shell ends; local end supports shorten 16.25→12.25 mm. Middle pair for six screws unchanged. Re-export matching bottom plate after this change. Check perpendicular bore overlap; this does not imply longer installed screws are safe.

- Upper end-cap rails are 8.25 mm long (4 mm shorter than lower 12.25 mm supports), including their webs/gussets. Upper pilots pass through the full rail; lower pilots remain 11 mm deep, bottom boss centers remain 10 mm from ends. Editor exclusions follow the separate upper/lower lengths.

- Minimum enclosure width is 34 mm, shared by numeric field/correction toast, drag resizing and structural validation. At 34 mm, lower supports leave 9.5 mm between them; six-screw centers have 7 mm minimum spacing (0.6 mm between Ø6.4 countersinks). Existing component layout conflicts remain separately editable.

- Joystick library distance from outside face is now 16.5 mm (increased 0.5 mm). Post locations, outlines and blind bore depth remain unchanged. Existing placed components retain their saved values.

- End-cap CNC chamfer uses a separate gcode/end-cap-chamfer.nc program for positive Chamfer cap outside-edge settings. Fixed 90° included-angle V-bit produces 45° bevel; defaults cutting diameter 6.35 mm, tip diameter 0 (sharp), editable in Manufacturing. Run chamfer FIRST on intact taped stock, then stop/change to flat end mill, re-probe G54 Z on uncut stock top with touch plate compensation, retain G54 XY and workholding, run end-cap.nc SECOND. No automatic tool changes/probing. Both programs share feed/plunge/stepdown, stock origin and one-cap setup. Fillets are not approximated as chamfers. Wood chamfer preview/STLs now match CNC; plastic retains chamfer/fillet. No file for zero/sharp/fillet; README explains omission.

- Side screw fit tuning: sideways extrusion pilot diameter 2.7 mm, end-cap through-hole diameter 3.6 mm, shared preview/STL/CAM. Existing centers/depths/head recesses retained. Bottom screw pilots and plate holes unchanged at 2.5/3.4 mm. Existing 2 mm support-envelope check leaves 0.65 mm beyond the enlarged sideways pilot.

- Bottom plate fit tuning supersedes its older hole dimensions: Ø3.6 mm clearance, Ø6.8 mm countersink mouth, 90° included angle and 1.6 mm depth. Bottom boss pilots remain Ø2.5 mm; screw centers unchanged. At minimum 34 mm width/six screws the 7 mm center spacing leaves 0.2 mm between countersinks.

- End-cap holes are configurable: capHoleDiameter (3.6 mm), capHeadDiameter (6 mm), capRecessDepth (3 mm), capCountersunk (false). Checkbox selects cylindrical recess or 90-degree countersink, depth (head-hole)/2. At least 1 mm cap material remains. Preview, STL, JSON/MCP and CAM share settings; rail/bottom boss pilots unchanged. Countersinks use the V-bit program first, including with no perimeter chamfer; flat-end-mill program omits cylindrical recesses. Reject insufficient V-bit size or through-cap tip depth. Local only.

- 2026-11-12 joystick test-print correction from references/images/joystick.jpeg: mounting-pattern offsetX=1.8, offsetY=2.5 relative to cutout center (was +0.5/-0.5). Preserve window position/diameter, 20 x 26.5 post pitch, 16.5 distance from face, and existing post diameters/bores/flats. Photo estimates approved for test printing, not verified dimensions. Applies to new library placements; existing placed instances retain saved guide offsets. Local only.

- Joystick offset correction also moves the deep inward flat to post (-10,-13.25), now nearest the window (bottom-left in unrotated control view). That post flatWall=-0.5; all three others +0.5, including former relieved (-10,+13.25). Regression checks nearest post by measured distance to cutout center. Library preset updated; saved placements remain self-contained.

- 2026-11-13 joystick preset follows user screenshot: rotation 270 degrees, guide offset X +0.8 / Y +2.5 mm. Preserve diameter 22.8, internal fillet, distanceFromFace 16.5, no fence, and all four shown post dimensions/deeper flat at (-10,-13.25). Placement X/Y and enclosure settings are not component defaults. Existing placements retain saved settings.

- Front is the narrow vertical face, viewed externally from in front of the case; tab order Control surface, Back, Front, Assembly, Manufacturing. Front local X follows case X (unmirrored), Y increases upward from its exterior bottom at world Z=rise; its height is rear height minus twice rise. Same editor/component/export tools as Back. Saved projects without front load an empty front layout.

- Support exclusion collisions must use actual cutout contours, not axis-aligned bounding boxes. Circle vs rectangle uses exact closest-point distance; rotated/rounded rectangles use their contour with edge-treatment clearance. Guide posts are checked as separate footprints; empty space between posts is not occupied. Retain existing support-zone geometry and actual collision blocking across Control surface, Back and Front.

- Screw-post UX: choosing Screw posts starts with one centered post, zero offsets, no fence. Circular cutouts use a matching bore and full distance-from-face depth. A pilot fully contained in the circular through-opening may reach the face (no blind floor); all other pilots retain 0.8 mm floor. Errors identify post number, offending dimension and allowed range. Existing multi-post presets unchanged.

- Pattern counts have no fixed 20-row/column or 400-instance cap. Browser layouts likewise no longer impose 400 cutouts; saved JSON accepts larger layouts. Counts are positive safe integers (circular >=2). Preview/Apply check translated cutout bounds against the actual face; rectangular extent is checked before allocation. Public MCP request/schema resource limits remain separate from browser editing; project file byte-size validation remains.

## Alignment menu — 2026-11-21
- Alignment opens a compact dialog centered under its toolbar button and clamped to the workspace, like Pattern. Left/Center/Right and Top/Middle/Bottom align nominal cutout bounds to the first selected unit; grouped items move rigidly. Back left/right follows the mirrored exterior view.
- Distribution and centering on the face live in the same menu. Commands apply immediately as one undo step; Escape/outside click dismisses. No selection disables the tool; alignment needs two units and distribution three.
- Verified all six modes with rotated groups in layout tests, and Left plus Undo in the local browser without retaining changes to the user layout. Local only; not deployed.

- User confirmed distribution belongs in this menu; both the toolbar button and dialog title are “Alignment.”

## Shared selection dimensions — 2026-11-23
- Multiple selected rectangles expose Width and Height; circles expose Diameter. Mixed values display Mixed; entering a value sets that local dimension on every selected cutout in one Undo step, including grouped selections. Mixed rectangle/circle selections do not expose ambiguous dimensions.
- Preserve each cutout center, rotation, corner size, group and mounting outline/fence/post geometry. Reject dimensions too small for an existing corner radius atomically with an actionable error. Normal face conflicts remain visible through existing validation.
- Build and 24 layout tests passed; browser verified shared height editing and Undo, restoring test geometry. Local only, not deployed.

## Back inspector X — 2026-11-23
- Display and edit Back cutout X from the exterior view’s left edge, positive rightward: view anchor X = face width − cutout width − stored X. Preserve physical placement and saved coordinates; convert at the inspector boundary. Retain unrotated-anchor semantics for rotated cutouts. Front and Control surface unchanged.

## Shallow back seating ledge — 2026-11-23
- User clarified that Back needs a small continuous 2 mm plate ledge without the tall continuous 45-degree ramp. Rear shelf now projects 2 mm under the actual plate and is 2 mm thick (implementation assumption), parallel to the plate. Preserve the front ramp, local bottom bosses/end rails, plate seating plane and exterior bottom frame. Rear continuous exclusion margin follows the flat shelf; local boss exclusions remain.
- Build and four targeted geometry tests pass: connected watertight solids, no plate overlap, exact 2 mm seating reach at 0/10/30 degree total angles, and absence of the higher rear ramp between bosses. Local only, not deployed; physical print/support behavior remains untested.

## Beveled rear ledge and shorter bosses — 2026-11-23
- User accepted a small bevel after the flat ledge failed the control-surface-down overhang test. Retain 2 mm plate contact, with a 0.1 mm tip and 45-degree print-facing bevel returning to the rear wall. Front shelf unchanged.
- Bottom boss roofs now reference the actual slim sideways rail center/radius, replacing the legacy broad 3.9 mm reference. Preserve the minimum 1 mm-high rim at the inward edge to fully enclose pilots; this can keep the boss slightly taller than the exact rail ramp. Shared keepouts follow the new roof. Prior tests prescribing the old roof were updated to the new specification; mouth-enclosure and print-facet checks remain active.

## Boss roof flush correction — 2026-11-23
- Prior 1 mm-high rim at the outer collar edge still lifted boss roofs above rail ramps. Reduce that guard to a 0.5 mm radial surround beyond the pilot and 0.2 mm tip height. Default boss roofs are now exactly coplanar with their respective rail ramps. At extreme angles the minimal hole-enclosure guard can still raise them; do not promise exact coplanarity for every configuration.
- Collar outer edge may taper into the plate seat. Regression probes check actual material around the pilot at 1.5 mm radius, sampling between seat and roof where thin, rather than requiring the formerly tall full-width collar. Shared roof continues to drive solid, bore and rear/front exclusion projections. Local only.

## Bottom bosses closer to end caps — 2026-11-23
- User requested 2–3 mm outward movement; use 2 mm. Outer bottom screw centers now sit 8 mm from shell ends instead of 10 mm; matching plate holes follow. Six-screw middle stations remain at width/2. Lower local end supports end at 10.25 mm, enclosing the shifted 2.25 mm-radius collars. Upper supports unchanged. Exclusions derive from the shared positions.
- At default geometry, bottom/end-cap bore surfaces remain separated by approximately 0.47 mm front and 0.23 mm back; moving along X does not alter this transverse spacing. Export matching shell and plate together. Local only.

## Bottom editor — 2026-12-01
- Add Bottom tab between Front and Assembly. Bottom means the removable plate, viewed from outside underneath with front at screen bottom, X positive right and Y toward the back. Editor dimensions are the actual inset rectangular plate; its local origin excludes the enclosure rim. Stored bottom coordinates map to reversed world X, consistent with an external underside view.
- Same cutouts, edge treatments, internal outlines/fences/posts, selection and pattern tools. Bottom operations modify the plate only and use plate thickness. Exclusions protect countersink mouths, 2 mm seating shelves and localized extrusion support overlaps; four/six screw options remain shared. Bottom SVG/DXF join package exports.
- Clipboard persists across face tabs; Paste must be available with no destination selection. Cross-face paste keeps cutout dimensions and group structure; it must not scale mounting geometry.

## UI/MCP consistency — 2026-12-01
- Editing semantics belong in src/editing.ts and geometric layout helpers, not separate adapter implementations. Both adapters use the same height/top anchoring, cap-link initialization, face-relative alignment/rotation, dimension edits, grouping, pattern generation and cross-face paste. MCP edit_selection exposes these operations, expanding groups and retaining ordered first-selected anchors.
- No 64-shape MCP cap. Keep the explicit 2 MB portable-project/request budget and public endpoint rate limit. Reject oversized pattern allocation before generating copies; do not hide a separate shape-count cap in the MCP adapter.
- Hardware exclusion paths and guide outlines are shared by UI and MCP preview via src/face-preview.ts. Conflict IDs/messages come from designConflicts. MCP previews remain 2D; browser-only camera/history/clipboard state is not a server feature.
- New editing features must use shared helpers and add parity cases in tests/mcp.test.ts across all four faces, especially mirrored Back and rotated groups. CI runs these as part of pnpm test. Generated IDs are normalized for comparisons; all geometry/coordinates/guide data must match. Keep tool descriptions and references/mcp.md current.
- Compact-profile tests must follow the shortened 45° boss roofs: fixed probes enforce the minimum seating surround, roof-bounded probes check remaining support, and sideways pilot cavities are excluded from expected plastic. Retain open-pilot and separate-bore checks. Do not require the superseded constant-height 2.5 mm full ring, or treat these geometric checks as proof of screw pull-out strength.
- Compact bore clearance correction: bottomCenters minimally shifts front/back Y stations inward when needed to retain 0.2 mm between Ø2.5 bottom and Ø2.7 end-cap bore envelopes along nominal M3x6 reach. Default 50/10 chamfer is unchanged; 20/0 fillet moves ~0.343 mm per side. Matching shell and plate exports are required for affected profiles. All 112 tests now pass; the old accepted-failure release exception is resolved and must not be carried forward.

## Internally mounted male DB-25 — 2026-12-04
- Builtin DB-25 male · internal mount uses a rear-mounted flange, no fence. NorComp Panel_Cutout_D-Sub-Single.pdf rear-mount DB25 row: 42.52 × 10.67 mm tapered opening, R2.51, 10° sides, Ø3.05 mounting holes at 47.04 mm pitch. Wider edge at high local Y.
- Editable prototype assumption: centered 54 × 14 mm rectangular flange recess, distanceFromFace=1.6 mm, based on recommended ~1.65 mm maximum rear-mount panel thickness. Actual connector flange, mating reach, fastener choice and print tolerance require hardware fit review.
- Optional rect taper in degrees (0–30) narrows the low-Y edge; shared rectangleOutline drives UI, solids, vector exports and MCP. Persist taper in portable JSON/MCP. Existing rectangles unchanged.

## Assembly visibility and Top terminology — 2026-12-04
- User renamed Control surface to Top. Use Top in visible face labels; retain internal control key and existing portable/export identifiers.
- Assembly has independent preview-only Show/Hide extrusion, plate and end-cap controls. Hidden extrusion includes its attached guides/posts and conflict overlays. Exports remain complete.

- User terminology correction: call the main printed shell Enclosure in Case Builder UI, including Parts and Show/Hide enclosure. Extrusion remains a technical operation term; existing STL identifiers are unchanged.

## Optional circular face-opening diameter — 2026-12-12
- Circular cutout edgeTreatment accepts optional diameter, shown as Face opening diameter (optional). Blank keeps full local-wall relief; existing projects remain unchanged.
- Diameter is the widened mouth on the selected internal/external face. Relief depth/radius=(diameter-bore)/2; chamfer remains 45°. Require bore < diameter <= bore+2*local face thickness. Remaining material retains straight through-bore.
- Geometry, exclusion padding, JSON and MCP use the same optional value. Rectangular treatments retain existing behavior.

- Face toolbar Export beside Fit view opens SVG, DXF and 1:1 PDF options for the active face. Keep header Export package separate for the complete manufacturing ZIP.

## Internal feature
Internal feature is a standalone face object with no through-cut. Start with a 10 × 10 mm rectangle, no fence and Distance from face equal to local thickness + 2 mm. Support circle, polygon and screw posts too. Preserve existing attached and group guides. Show internal features in Assembly, STL and dashed PDF references. Omit them from SVG/DXF cutting contours.

## Registration
- Registration belongs to each object and independently to a group. Four visible bounds corners and center control inspector X/Y and numeric size edits. Default bottom-left. Changing registration alone never moves the design. Preserve member choices across grouping and ungrouping. Rotation stays centered and drag handles keep the opposite corner fixed.
