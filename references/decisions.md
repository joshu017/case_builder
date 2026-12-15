# Decisions and assumptions

## Confirmed
- 10 degrees TOTAL, symmetric trapezoid, ±5 degrees about the centerline. This correction supersedes any earlier interpretation of the Takachi page.
- Adjustable rear exterior height, 50 mm default; recessed flush bottom plate; adjustable wooden cap overhang down to 0.
- Stock Masuter, 6 mm wood, 1/16 or 1/8 inch flat end mills, tape for initial tests.
- Local storage and self-contained JSON projects including custom components, no accounts.

## Implementation choices for first test
- 180 x 110 mm starting plastic footprint; 3 mm walls/plate; 1.5 mm cap overhang.
- Four end-cap socket-head screws, 3.4 mm clearance bores, 6 mm diameter x 3 mm deep head recesses. These hardware dimensions are editable in code and must be checked against the selected physical screws before production.
- 12 mm protected layout margin to reserve hardware and shell attachment space.
- Tape-only CAM initially. Clamping requires a later fixture/keepout and retention strategy; do not relabel the tape program.
- Feed 250 mm/min, plunge 80 mm/min, stepdown 0.5 mm are provisional test inputs, not validated wood-specific machining recipes.
- End caps machined separately with outside face upward; same symmetric part works on either end. No tool change or decorative edge bevel operation.
- Browser-local geometry avoids a CAD server and keeps projects self-contained. No backend API is needed yet.

## Pending deployment
- Select Cloudflare account; pass authenticated Snyk dependency/code scans; review local build before requesting push/deploy approval under ~/workers instructions.

## First test build

Implemented: two layout editors, rectangle/circle primitives, selection/grouping/copy/paste, independent row/grid repetition, project component library, local save and JSON import/export, symmetric parametric solid model, hardware clearances and dedicated bottom bosses, corner styles, cap overhang, interactive assembly/exploded preview, procedural wood appearance, printable STL orientation, SVG/DXF cutouts, tape-only Masuter end-cap CAM and ZIP packaging.

The hardware margin is dynamic (at least 12 mm, larger for thicker walls/corners). Bottom screw centers move inward with wall thickness so their countersinks stay within the plate. Printable geometries have mathematical checks; physical commissioning remains separate. See validation.md for actual test coverage.

## Reinforcement revision — 2026-11-07

User requested internal chamfers at the screw-rail/wall junctions to match the reference. The shell now includes continuous 45-degree webs on both sides of each rail's front/rear wall connection, plus the upper rails' control-surface connections. Webs overlap the faceted cylinders and wall to avoid tangent-only seams and trapped cavities. The existing exterior, pilot centers, caps and bottom recess remain driven by the same parameters. Dynamic protected layout margin is now at least 18 mm to reserve space for reinforcement.

## Reduced reinforcement and M3x6 bottom screws — 2026-11-07

The user rejected the large tangent braces as too bulky. Replace them with 1.25 mm chamfers at the existing wall/cylinder intersections; reserve a minimum 13 mm hardware margin. Small bonded overlaps prevent disconnected slivers and internal cavities. This supersedes the earlier full tangent-web design.

The user's bottom screw photo specifies M3x6 flathead but no head diameter/angle. Retain the 90-degree, 6.4 mm mouth / 3.4 mm bore / 1.5 mm deep exterior countersinks and make the hardware preview conical with 6 mm overall length. Existing STL seats were already countersunk; the old preview's cylindrical heads were misleading. Nominal default engagement is 6 - 3 - 0.25 = 2.75 mm. Warn on thicker plates to select longer screws. Actual fit remains unverified without the hardware dimensions/print test.

Manufacturer references confirm head sizes vary: https://www.accu.co.uk/phillips-countersunk-screws/989273-SIK-M3-6-CS-BZP lists a 90-degree head and 5.6 mm diameter; https://www.accu.co.uk/countersunk-socket-head-screws/770509-ZF602M3X6-LOW lists 6 mm diameter. These are references for the assumption, not identification of the photographed screw.

## Both cap manufacturing formats — 2026-11-07

User selected always including printable end caps alongside the existing CNC program, with no mode selector. ZIP now contains end-cap-left.stl and end-cap-right.stl in addition to enclosure.stl, bottom-plate.stl and end-cap.nc. Caps use existing assembly geometry and thickness/overhang/hole settings, rotated flat with the inner face on the bed and head recesses upward. The existing wood thickness setting also controls printed cap thickness. End-cap printer bounds are checked separately. Export regression tests reconstruct both STL meshes and verify volume, thickness, minimum Z, and upward-open recesses at three thicknesses.

## MCP on the existing Worker

- User approved adding LLM-assisted design through the same Worker after reviewing the proposed stateless design.
- Implement seven tools: create_project, update_enclosure, place_component, replace_layout, validate_project, preview_project, export_package. Use existing project/geometry/CAM/export code.
- No accounts or persistence for MVP. Full project JSON travels with requests; embedded ZIP/SVG resources travel with responses. Browser handoff uses Open project, not live synchronization.
- Preview is dimensioned 2D SVG, not a 3D render. Cutout overlap warnings do not validate electronics bodies or wiring. This limitation is included in tool instructions/results.
- Public stateless endpoint is bounded to 256 KiB and 64 cutouts per face, plus rate limiting. Larger projects remain usable in the browser.
- Manifold precompiled WASM successfully generated a complete package in local workerd. Production validation recorded separately at release.

## wrong.rodeo interface refresh

- User requested the reference site's design system across the app: exact metal/ink/vermilion palette, Bricolage Grotesque display headings and Instrument Sans body.
- User requested a thinner banner, removing unnecessary padding and second-line subtitle. Desktop header is 54 px with ~32 px controls; save status is a compact accessible indicator.
- Latest correction supersedes keeping the old green default: NEW projects use blue-gray #71808A. Walnut stays the default cap material. Existing project colors remain unchanged.
- Controls, coordinates, geometry, project format and manufacturing workflow remain unchanged. Responsive stacked header on narrow screens is retained to keep actions usable.

## Compact interface revision

- User requested shorter navigation, smaller inputs, reduced spacing, permanently expanded settings, and side-by-side Plastic color / Wood.
- Replaced all disclosure controls with permanent sections, including Repeat selection. Navigation is 38 px and inputs 28 px. Profile style and radius also share a row.
- Shortened redundant helper prose while retaining hardware sizes, symmetric slopes and thicker-plate warnings. Canvas height adapts to browser height.
- User reviewed the local preview and explicitly approved deployment. Normal enclosure controls fit the 1366×768 viewport; selected-cutout tools can still require sidebar scrolling.

## Control-surface-down print gussets and cap material

- User asked to revisit the extrusion for support-free printing, then explicitly preferred straight 45-degree gussets over curved ramps. This supersedes the previous requirement to keep all reinforcement limited to small 1.25 mm junction chamfers.
- Bed-facing rail gussets use straight 45-degree profiles in the ACTUAL export orientation; local bottom-screw gussets are 8.6 mm wide. Exterior, screw centers and removable plate fit are preserved.
- Default blank-shell volume rises from 132163.87 to 138483.76 mm³ (+4.78%). Sampled triangle normals identify zero internal facets steeper than 45 degrees after excluding the end pilot bores and first-layer perimeter region. This geometric check does not establish a physical support-free print.
- Keep circular 2.5 mm horizontal tap bores for existing hardware. Back apertures can still need bridging/support. Edge treatments and filament/cooling/layer settings need slicer and print review.
- Validate rear cutouts against local screw-pad gusset keepouts; otherwise a previously valid cutout near a lower screw could leave reinforcement behind its opening.
- Plastic added to Wood dropdown; case and caps share the selected plastic color/material. Walnut remains default. All output formats remain available.
- Simplify face selectors to plain gray backgrounds without red stripe or pressed movement.
- Local comparison SVG, full package and 25 mm print-oriented coupon generated for review. User approved and this revision was deployed to joshjacobson.net/casebuilder.
- User also requested wrong.rodeo/casebuilder. This supersedes the earlier deferral; deployment is authorized but pending access to its Cloudflare zone (not visible to the current Wrangler OAuth login).

## Editor tools, rounded bosses and internal guides

- User requested a new local review with rounded bottom-screw gusset footprints, stationary geometry feedback, arbitrary decimal measurements, icon alignment/distribution/centering, marquee selection, group repetition, front-at-bottom control view, rounded/chamfered rectangular cutouts and a plate visibility toggle.
- User explicitly approved implementing rectangular internal guide walls now. Guide dimensions are the inner cavity; offsets are relative to cutout center in face coordinates. Default guide height 2 mm and wall 1 mm. The initial cavity is cutout width/height + 2 mm; user supplies component dimensions and fit allowances.
- Store guides with cutouts so library, copy/paste and grouped repeat carry them together. Keep the existing version-1 project format with optional fields for backward compatibility. Preview and STL share solids; SVG/DXF remain cutout-only manufacturing drawings.
- Align horizontal means common Y center; vertical means common X center. First selected unit anchors alignment; groups are units. Distribution spaces centers between extreme units; centering moves selection bounds as a unit relative to the current face. Arbitrary reference rectangles remain future work.
- Stored coordinates are unchanged; both editor and SVG now display Y upward from bottom/front. DXF uses stored Cartesian coordinates directly.
- Added 0.02 mm bonded extension at rail ramp tangency to avoid an almost-collinear mesh sliver after the rounded boss Boolean intersection. Bed-facing slope remains 45 degrees.
- Later user refinement: eliminate the nested center work-area card. Heading, toolbar/drawing area and bottom information form three direct rows on the center background. Status feedback stays overlaid and cannot reflow the drawing.
- wrong.rodeo remains deferred by the user's latest instruction. This new editor/geometry revision is local only pending review.

## Remove redundant layout headings

User requested removing the entire duplicate Control surface/Back heading area. Layout tabs now begin with tools; SVG/DXF exports share the upper-right Undo/Redo/Fit view group. On narrow centers, whole toolbar groups wrap while export and history actions stay together. Geometry feedback remains an overlay below the toolbar; Assembly and Manufacturing headings remain.

The user approved the complete editor/guide/toolbar revision for deployment; released to joshjacobson.net/casebuilder. This supersedes the local-only status above. wrong.rodeo remains deferred.

## Inspector keyboard focus and default USB-C component

- User withdrew the reported viewport/zoom issue; no viewport change made for that report.
- Commit-on-blur previously rebuilt the right inspector and discarded browser focus. Tab now commits before resolving the next field in the replacement DOM; Shift+Tab works in reverse. Option changes preserve focus across inspector rebuilds.
- Add a global default USB-C preset available alongside existing custom libraries. Nominal clearance opening: 9.4 × 3.6 mm, fillet R1.8, no guide/fence. Inserted definitions are embedded into the project; custom definitions with the same ID are preserved.
- Reference: Amphenol 10168357 receptacle drawing https://cdn.amphenol-cs.com/media/wysiwyg/files/drawing/10168357.pdf. Connector interface and shell dimensions differ from panel clearance; the selected preset is a practical editable clearance allowance, not a guaranteed fit for every connector or cable overmold.
- Browser verified an edited cutout Width advances to Height; Shift+Tab returns to Width without losing the committed decimal value. This revision is local pending review.

## Pictured Behringer-style fader

- Requested “100 mm” conflicts with supplied drawing: body 75 × 9 mm, travel 60 mm, two M2 threaded mounts 71 mm apart. Follow drawing and label library entry 60 mm travel; a true 100 mm part needs its own dimensions.
- Default vertical orientation suits a mixer; slot and two mounting holes form a group on placement. One centered guide surrounds the full body. Body thickness shown as 7 mm is not the fence height: retain a shallow 2 mm alignment fence.
- Assumed editable manufacturing clearances: slot 66 × 3 mm R1.5 (60 travel + 5 mm stem length + 1 mm total clearance), Ø2.2 M2 panel holes, body cavity 75.4 × 9.4 mm (0.2 mm per side), wall 1 mm. Drawing does not specify a panel cutout or print tolerances; physical fit remains untested. Preset is available globally and embedded on placement, including MCP, without changing existing projects.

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

## Compact pattern operation and live preview

Replaced pattern dropdown with standard-size thin SVG rectangular/circular toggle icons beside Pattern. Added mouse center picker, centered/clamped popover placement, and dotted preview copies with guide outlines and center cross. Shared pattern calculation drives preview and Apply. Browser verified mouse picking, changing six instances to four (five preview copies to three), Cancel preserving two actual cutouts, Apply producing seven actual cutouts and removing preview, then Undo restoring the project. Build passes; local pending review.

## Draggable pattern source

Original selection is now a provisional draggable source for rectangular and circular operations. Preview and visible original use the same draft coordinates; actual project remains unchanged until Apply. Browser verified rectangular dragging with dialog visible and Cancel restoring exact original coordinates, circular source dragging, Apply adding five copies, and single Undo restoring the original 17-cutout project. Build passed; local only.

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
- Verification: 46 tests and production build pass, including measured mounting depths on both faces at 1/3 mm walls, fence on/off, circle/concave polygon solids, portable ZIP coordinates, and MCP attributes. Browser verified custom point editing, blank depth, fence toggling and Tab commits. Existing embedded stock button library definitions receive the 1.6 mm preset on future placement; existing placed parts remain unchanged. Local preview only; physical fit not yet tested.

## Joystick component — 2026-11-08
- Added Joystick · 41.5 × 35 mm PCB preset with offset Ø22.8 opening and four separate post outlines at 36.5 × 30 pitch. User approved 16 mm outside-face-to-PCB mounting depth and Ø6 posts/Ø2.5 blind M3 tap pilots; chosen pilot depth 6 mm.
- Assumed opening center follows module body reference rectangle: (16.1, 18.465) from PCB bottom-left. Drawing compatibility and actual lever clearance require physical testing.
- Verified 47 tests and build, including ray measurements of post top/pilot floor, connected solid, open aperture and ZIP round trip. Browser verified library placement and editable post settings. Local only, no deployment.

## Rotation — 2026-11-08
- Added decimal Rotation (degrees) attribute and icon-only rotate left/right 90° controls in center toolbar. Selected groups/multiple items turn as one rigid selection about combined cutout-bounds center. Attribute uses first selected orientation as reference. Outline offsets and screw posts rotate with their component.
- Verified 49 tests and production build: group center/spacing, inverse turns, decimal angles, rotated joystick pilot depths, rounded rectangle CAD/vector coordinates, project persistence. Browser checked quarter-turns, decimal entry, group selection, undo and margin validation. Local only, not deployed.

## Bottom screw boss removal — 2026-11-08
- User clarified bottom-plate bosses, not joystick posts. Removed discrete cylinders/local supports; retained continuous sideways rails and bottom screw bores. Plate dimensions and hole positions unchanged.
- Removed local rear boss keepouts. Hardware margins remain. CAD comparison checks screw stations are a subtraction-only version of an ordinary continuous rail section at 0/10/30 degrees. Render: output/rail-only-profile.png. Local only; not deployed.

## Component chamfer / fillet — 2026-11-08
- User confirmed wall thickness controls edge depth/radius. Added Opening edge (None, Chamfer 45°, Fillet) and Edge side (Internal, External). Joystick defaults to internal R=wall fillet. At wall=3: outside Ø22.8, inside Ø28.8.
- Full-wall relief leaves nominal size at opposite face; mounting outlines remain independent. Fillets use 32 quarter-circle segments in a single closed cutter mesh, avoiding marginal Boolean fragments and reducing Worker CPU/memory use. Solid tests verify connected output and measured profiles on both faces, both sides, rotated rounded rectangles, and persistence/MCP fields.
- 52 tests, build and Snyk SCA/Code scans pass. UI verified preset and external/internal controls. Physical clearance remains untested. Existing placed parts require explicitly choosing the edge treatment; saved designs are not silently modified.

## OLED and edge-cutter performance correction
- Added OLED · 128×32 · 0.91 inch: VA opening 24.384 × 7.584, external 45° chamfer, nominal 30 × 11.5 rectangular inner fence (1 mm wall, 2 mm height), offset (+1.708,−0.858). Distance from face unset; 1.26 mm is glass thickness, not a mounting depth. Tail routing remains a fit check.
- Initial live edge export exceeded Worker resource limits. Replaced sequential hull/cut fillet segments with one closed matching-contour cutter mesh. Targeted geometry test time fell from ~23 s to ~3.8 s; full 53 tests and fresh Snyk/build pass. Browser verified OLED placement/defaults and assembled external chamfer. Internal joystick relief is underside-only; old placements retain saved settings.
- Final Worker fix releases completed shell intermediates before rounded cap generation. Combined live MCP validation/export now passes and shell/plate STLs match local bytes. Released as Worker c584e7c3-b424-4f51-94c7-5e1dc17b1874.

## Cutout-center alignment verification
- User reported OLED/joystick misalignment in localhost. Saved cutout X centers were 103.1 and 100.292 mm. Existing Align vertical correctly moved OLED to 103.1 while retaining its fence offset; the user confirmed it works.
- Made cutoutCenter explicit across align/distribute/center and added regression coverage with actual starting coordinates and offset mounting geometry. 54 tests and build pass. Tested via a review tab on the same localhost saved project because attaching directly to the original tab was unavailable. Kept the user's aligned layout; closed only the review tab. Local changes not deployed.

## Plastic-relative fillet curvature clarification
- User clarified the plastic must be concave. CAD section confirms the existing local reversal already matches: depth=r*(1-cos(theta)), spread=r*sin(theta). Previous “convex” label referred to this incorrectly; corrected test/comment terminology without another geometry flip.
- Verified actual CAD cross-section (output/joystick-plastic-concave.png), 54 tests and build passed for this geometry. This curvature reversal is local only; deployed version remains the earlier convex plastic lip. No deployment requested in this clarification.

## Project filenames and library stability — 2026-11-09
- Added explicit project-name label, bordered input and pencil affordance without expanding header height. Name commits on blur/Enter or save/export; fixed stale name on Save after editing.
- JSON and ZIP downloads share sanitized project stem; ZIP has same named top-level folder. project.json remains its internal reload filename. Invalid-only names fall back to case_builder; portable device names protected, Unicode retained.
- Browser downloads for My Controller: Test? verified as My_Controller_Test.json and My_Controller_Test.zip; all 11 archive entries under My_Controller_Test/, matching project JSON.
- Fixed library jump caused by unsaved-defaults-first ordering: fixed built-in catalog order with saved content overrides, followed by custom items in saved order. Browser before/after placement order identical.
- 56 tests and build pass. Local only; not deployed. User's localhost project untouched; browser checks used isolated port 5174.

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

## SpaceMouse in Assembly — 2026-11-09
- User requested the same integration as the LP616 simulator. Reuse its official 3DxWare browser-service approach, not WebHID, raw USB, or a new local bridge. The optional 3DconnexionJS module and vendor files belong in the Git-ignored public/vendor/3dconnexion/ directory. Never commit the SDK. Local builds copy these files to dist when present. The README contains required attribution. Dynamic SDK import uses Vite BASE_URL for both localhost and /casebuilder/ hosting.
- One Connect/Disconnect SpaceMouse button in Assembly's bottom controls, with connection/error status in the tooltip. A pending connection can be canceled. No auto-connect or saved permission settings.
- Camera-only six-axis poses use Three's right-handed matrixWorld directly (unlike LP616's reflected renderer), millimeter-to-meter scale .001, Z-up coordinate system and current view frustum/model bounds. Validate rigid finite matrices and reject malformed poses. Preserve orbit distance and camera roll; avoid the animation-loop OrbitControls update while connected so it cannot overwrite driver orientation. Reset view restores Z-up.
- Explicit focus gating: Assembly + visible page + focused browser window. Inspector focus does not pause navigation. Pause in other tabs and outside the window; clean up SDK on disconnect/pagehide. Driver frame requests are serialized with connection/response timeouts and generation guards for stale callbacks.
- Verified 78 tests and build. Browser successfully connected to installed 3DxWare, showed active in Assembly, paused on Back, resumed in Assembly, and disconnected cleanly. Physical puck movement/axis feel has not been verified by the agent. Local only, no deployment.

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
- Replacement investigation: @zip.js/zip.js 2.24.0 supports browser/stream-based ZIP generation; standalone Snyk scan with dev/high threshold passed (one dependency, no vulnerable paths). Migration not yet implemented. Export API would become asynchronous; browser, Worker, test and script callers require coordinated updates and workerd verification. Transitive fflate paths still need resolution separately.

- 2026-11-10: user explicitly approved the specific fflate advisory exception and deployment. Recorded rationale, JSON-only intake restriction, follow-up and 2026-12-10 expiry in references/security-exceptions.md; .snyk ignores only SNYK-JS-FFLATE-22392372.

- Local trial requested: end-cap pilot depth 8→11 mm; outer bottom-screw centers 14→10 mm from shell ends; local end supports shorten 16.25→12.25 mm. Middle pair for six screws unchanged. Re-export matching bottom plate after this change. Check perpendicular bore overlap; this does not imply longer installed screws are safe.

Local 10 mm boss / 11 mm end-pilot trial: build passes; 83/84 tests pass. Compact-profile full bottom-pilot ring regression detects removed material at 20 mm rear height / zero angle after deeper sideways drilling. Preserve this failing physical-clearance regression for refinement; do not treat the trial as fully validated. Unclipped perpendicular pilot cylinders do not intersect at tested 0/6/10/30-degree angles with default wall/plate. Local example render uses 30 mm height, 6-degree angle, 2 mm wall/plate, 3 mm chamfer; it is not the user's saved project. No deployment.

- User requested upper supports shortened by 3–4 mm because they carry no bottom bosses. Chosen reduction: 4 mm, to 8.25 mm, with through pilots. Lower 12.25 mm supports, 11 mm pilots and bottom stations unchanged. Local review only.

- Width outside numeric limits now uses the shared red workspace error toast with a “Set width to <limit> mm” action. Applying the numeric correction commits the width even if existing layouts then conflict, consistent with editable invalid designs. Verified in a local browser: 20 mm triggers 40 mm correction, clicking sets field to 40; restored test project width to 180 mm. Upper-support targeted regression checks pass; the previously disclosed compact bottom-pilot-ring failure remains unchanged.

- Replaced legacy fixed 40 mm width cutoff with 34 mm after checking optimized support positions. Validated 34/35/36 mm CAD solids with four/six screws and separated countersinks; rejection below 34 mm and drag clamp follow the same limit. Width correction label derives from the input minimum. Browser recheck unavailable this turn (browser.user unavailable); earlier 40 mm correction click was verified. Local only.

- Increased joystick library distanceFromFace from 16 to 16.5 mm at user request. All four posts extend another 0.5 mm; 6 mm blind pilots retain their depth. User requested deployment after completion.

## Separate end-cap chamfer CNC program
- User requested a second G-code file and accepted 90° included angle, 6.35 mm cutting diameter and sharp-tip defaults. vBitDiameter/vBitTip are optional portable machining fields, with defaults applied for older projects and MCP.
- Use capEdgeProfile's positive chamfer size. Cutting angle fixed to 90° for the modeled 45° edge; cutter capacity checks depth against (diameter-tip)/2. Offset center outward by tip/2; plunge depth equals chamfer size. Multiple depth passes obey stepdown, retract before XY rapids. No through allowance on bevel.
- Run chamfer first on intact stock, then change tool and re-probe G54 Z on uncut stock top without moving stock or changing XY. Programs clear G92, so set/probe G54 explicitly. Manual Z-touch plate operation, no unverified probe macro.
- Wood caps now display/export the same chamfer as the CNC program; fillet remains plastic-STL-only. No chamfer file for fillet/sharp/zero size; archive README states why. Physical feeds/wood/tool fit remain untested. Local work; deployment not yet requested for this feature.
- Verification: build/typecheck and diff whitespace checks passed; full suite 86/87, only previously accepted compact bottom-pilot-ring failure remains. New tests cover tip compensation, modal setup/retracts, stepdown, minimum cutter diameter, shared stock origin, archive program inclusion/omission, portable V-bit fields, and wood/plastic bevel consistency. Existing perimeter-only tests explicitly disable the independent cap bevel so they continue checking their intended shell/perimeter constraints.
- Browser: Manufacturing shows V-bit settings and instruction sequence; current project's cap Fillet temporarily changed to Chamfer to verify toolpath preview/sequence, then restored to Fillet. Physical machining not tested. No deployment.

## Side screw fit tuning — 2026-11-11
- User requested +0.2 mm diameter on sideways extrusion holes and end-cap through holes: 2.5→2.7 mm and 3.4→3.6 mm respectively. Centers, rail exterior, hole depths, head recesses, bottom screw pilots/plate holes and component posts unchanged. Cap CNC uses the same 3.6 mm clearance size as preview/STL. Retained 2 mm outer support check now guarantees 0.65 mm beyond the enlarged side pilot, previously 0.75 mm. Local only.
- Follow-up: bottom-plate clearance diameter 3.4→3.6 mm, countersink depth 1.5→1.6 mm (chosen modest +0.1 mm), retaining 90° included angle, hence mouth diameter 6.4→6.8 mm. Boss pilots remain exactly 2.5 mm. Minimum-width six-screw spacing remains 7 mm, now leaving 0.2 mm between countersink mouths. No station moves.
- Validation: build passed, full suite 87/88 with only the pre-existing compact bottom-pilot-ring failure. Added solid probes verifying side/cap/plate diameters and unchanged boss pilots, plus CNC cutter-radius verification; countersink test now measures 0.9 mm cone depth at radius 2.5 mm. Browser visual check incomplete: dev server had stopped and was restarted; browser navigation remained blocked on its connection-error page. No deployment.

- End-cap holes are configurable: capHoleDiameter (3.6 mm), capHeadDiameter (6 mm), capRecessDepth (3 mm), capCountersunk (false). Checkbox selects cylindrical recess or 90-degree countersink, depth (head-hole)/2. At least 1 mm cap material remains. Preview, STL, JSON/MCP and CAM share settings; rail/bottom boss pilots unchanged. Countersinks use the V-bit program first, including with no perimeter chamfer; flat-end-mill program omits cylindrical recesses. Reject insufficient V-bit size or through-cap tip depth. Local only.
- Verification: build passes; 88/89 full-suite tests pass with only the previously recorded 20 mm thin-case pilot-ring failure. New parameterized-hole test passes, including conical surface ray measurement, cylindrical CAM dimensions, saved JSON, countersink-only archive, and V-bit tip/stock checks. Browser review blocked by unavailable browser user API; no deployment.

- 2026-11-12 joystick test-print correction from references/images/joystick.jpeg: mounting-pattern offsetX=1.8, offsetY=2.5 relative to cutout center (was +0.5/-0.5). Preserve window position/diameter, 20 x 26.5 post pitch, 16.5 distance from face, and existing post diameters/bores/flats. Photo estimates approved for test printing, not verified dimensions. Applies to new library placements; existing placed instances retain saved guide offsets. Local only.

- Joystick offset correction also moves the deep inward flat to post (-10,-13.25), now nearest the window (bottom-left in unrotated control view). That post flatWall=-0.5; all three others +0.5, including former relieved (-10,+13.25). Regression checks nearest post by measured distance to cutout center. Library preset updated; saved placements remain self-contained.

- 2026-11-13 joystick preset follows user screenshot: rotation 270 degrees, guide offset X +0.8 / Y +2.5 mm. Preserve diameter 22.8, internal fillet, distanceFromFace 16.5, no fence, and all four shown post dimensions/deeper flat at (-10,-13.25). Placement X/Y and enclosure settings are not component defaults. Existing placements retain saved settings.

## Front editor — 2026-11-14
- Added Front tab between Back and Assembly. Uses exterior narrow-front view, X unmirrored, Y up from front bottom; height = rear height − 2×rise. Face resize updates rear height while retaining angle/depth. All shared shape/component, selection, rotation, pattern, alignment, undo and inspector tools are available.
- Front cutouts, edge relief, guides/platforms and posts map inward toward the rear at world Y=0 and Z=rise. Margins and local rail/boss exclusions use front-side profile geometry; preview conflict overlays use the same transform. Raising rear height anchors both vertical layouts to their upper edge.
- Front is portable in JSON and stateless MCP, with empty layout for older saves. Added front SVG/DXF to package and MCP preview/report. No deployment requested.

## Exclusion false-positive correction — 2026-11-14
The Front circle screenshot exposed an axis-aligned bounding-box collision at a support-zone corner. Replaced cutout bounds collision with exact circle/box distance or polygon contour overlap plus radial edge-treatment clearance. Guide collisions use individual insertion footprints with fence clearance, eliminating spurious solid rectangles between posts. Zones themselves remain unchanged and shared by drawing/validation; actual intersections continue to block exports. Added regression for clear circle bounding-box corner, actual collision, edge-treatment clearance, rounded/rotated shapes, separated posts, and solid aperture volume. Local only, no deployment requested.

## Single centered screw post — 2026-11-17
User wants one Ø2.7 through hole with a coaxial support post. Prior default inserted four offset posts with 6 mm pilot depth even at 6 mm distance from face, triggering an opaque combined validation error. Screw posts now initializes one centered post (default outside Ø6, growing for larger openings), zero offsets and matching circular bore. Circular through-opening fully containing the bore exempts it from blind-floor validation; depth still cannot exceed distance from face. Offset blind posts retain 0.8 mm floor. Validation errors now give post number, dimension and numerical limit, including imports. Existing custom/joystick posts preserved. Local only.

## Pattern count correction — 2026-11-20
Removed arbitrary pattern count input maxima and algorithm limits, plus browser insertion and portable-layout 400-cutout limits. Counts remain whole numbers, pattern bounds must fit the selected face, and existing geometry validity rules still apply to exports. Rectangular endpoint check rejects oversized extents before generating copies. Verified 21-column row, 500-cutout grid/reload, and 501-instance circular pattern. Public MCP request limits and JSON byte limit remain unchanged. Local only.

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

Bottom face verification (2026-12-01): local build passes; 107/108 tests pass. The sole failure is the previously recorded compact-profile pilot-ring test (20 mm / 0°, chamfer), unchanged by this feature. New bottom geometry, countersink/shelf exclusion, cross-face paste and MCP tests pass. Browser verified Bottom tab and Control surface → empty Bottom paste, then undid the test paste to preserve the user's layout. Screenshot: output/bottom-editor-review.png. No deployment performed. Bottom guides/posts can affect bed contact in the existing countersinks-up STL orientation; export README now calls for slicer orientation/support review.

## Reconciled boss regression and UI/MCP parity — 2026-12-01
- Replaced the obsolete compact-case constant-height ring test with fixed minimum seat-surround probes, roof-bounded material probes, open-pilot checks and nonintersecting nominal M3x6/bottom-pilot versus sideways-bore checks. Known sideways bore cavities are subtracted from the expected material, rather than demanding plastic inside a hole.
- The new bore separation check exposed an actual compact zero-angle fillet interference. bottomCenters now applies a minimal transverse offset to retain 0.2 mm separation between Ø2.5 bottom and Ø2.7 sideways pilot envelopes through nominal M3x6 reach. At 20/0 and default 3 mm plate: fillet moves front/back stations inward by about 0.343 mm; chamfer moves them about 0.131 mm to meet the same clearance. Default 50/10 chamfer coordinates are unchanged. X remains 8 mm from each end. Shell, plate and exclusions all use these centers; export matching parts for affected configurations. This is geometry clearance, not tested screw strength.
- Shared src/editing.ts now drives UI and MCP height anchoring, cap unlink initialization, alignment/rotation/dimensions, grouping, patterns and paste. MCP exposes edit_selection with ordered IDs and group expansion. Low-level replace_layout retains raw coordinate semantics. MCP previews use src/face-preview.ts for exactly the same exclusion paths and mounting outlines, and designConflicts for red features/messages.
- Removed MCP's 64-shape limits; 2 MB byte budget is shared through src/limits.ts, including an allocation guard for patterns. Request envelope counts toward the HTTP limit. Browser edits roll back atomically if the result exceeds the portable-project budget. Public rate limit remains unchanged.
- Validation: build/typecheck pass; all 112 tests pass (zero expected failures). Parity cases exercise 17 operations on all four faces, rotated groups, circular patterns, invalid operations, shared conflicts/exclusions and >64 shapes. Real Streamable HTTP MCP client passed initialize/list/edit_selection/preview/export against local workerd, including Bottom cutouts. Browser rotation, cross-face paste and Undo verified; test mutations were undone, retaining user's 20 Bottom cutouts. Screenshot output/parity-ui-review.png. No deployment performed.
- Future changes must implement shared operations first, extend parity coverage, and update discovered tool descriptions and references/mcp.md. CI already runs parity tests under pnpm test on pushes/PRs. Browser-only view/history state stays separate from the stateless API.

## 2026-12-04 — Male DB-25 internal mount
Requested: library preset for the male pin connector, flange inside enclosure. Added grouped tapered opening and two mounting clearance holes, without a fence. Source: https://content.norcomp.net/rohspdfs/Connectors/PanelCutOuts/Panel_Cutout_D-Sub-Single.pdf (rear-mount DB25/44HD row): 42.52 × 10.67 mm, R2.51, 10° taper, Ø3.05 holes, 47.04 pitch. Rounded-dimension reconstruction differs from tabulated arc-center spans by at most 0.02 mm.
Assumptions: 54 × 14 mm flange recess and 1.6 mm remaining mounting skin; the manufacturer recommends maximum ~1.65 mm rear-mount panel thickness depending on hardware. No universal body/cable envelope or guaranteed hardware fit is claimed. Recess dimensions and distance remain editable. Existing placed parts remain unchanged. Local browser placement reviewed and undone to restore user's test project; not deployed.

## 2026-12-12 — Optional face-opening diameter
User requested adjustable circular relief mouths for small countersunk M3 heads, explicitly optional. Added edgeTreatment.diameter and inspector field; blank retains full-wall behavior. Example Ø3 to Ø5 makes 1 mm-deep 45° chamfer on selected face. Fillet uses same optional radius/depth rule. Shared margin checks use actual spread; bottom uses plate thickness. Focused geometry tests verify open relief on chosen face and remaining straight bore on opposite face; JSON/MCP preservation tested. Not deployed.

## Shared group features — 2026-12-12
A single selected group can carry one shared outline, fence, mounting distance or post layout in addition to individual guides. Offsets use the group cutout center. The default rectangle clears the cutouts and member guides by 1 mm per side. Ungrouping removes the shared feature and keeps individual features. Undo restores the group. Nested groups are unsupported. For combined mounting operations check the resulting solid for hardware fit.

## Printable face templates — 2026-12-13
The face toolbar Export dialog beside Fit view offers SVG, DXF and a 1:1 PDF of the active face. Header Export package stays independent with the existing full manufacturing ZIP. PDF uses nominal through openings in editor orientation, the actual face boundary, and Bottom screw bores with dashed countersinks. Letter is the default, with A4 available. Larger faces tile with 10 mm overlap. Print at actual size and check the 50 mm reference.

## Numeric input expressions — 2026-12-13
Numeric fields evaluate decimal arithmetic on Enter, Tab or blur. Pattern previews evaluate while typing. Only the finite numeric result enters the project, undo history and manufacturing data. Existing dimension limits still apply. Multiplication accepts x, X, × or *, and division accepts / or ÷. Parentheses and signed numbers are supported. Polygon and post entries use the same parser per coordinate.

## Selection coordinates
Groups and multi-selections use the lower-left corner of the combined rotated cutout bounds in the current face view. Guides and edge relief do not affect the reference. X increases rightward even on Back. Editing either field translates every member together. MCP edit_selection operation position accepts x and/or y in the same coordinates.

## Direct face printing
Ctrl+P, Command+P and Export → Print request printing of the same 1:1 PDF made by Export → PDF for the active face and current paper choice. Assembly and Manufacturing retain normal browser shortcuts. Browser PDF support and printer scaling remain outside the editor's control. Verify the 50 mm reference at actual size.

## Printed internal features
Face PDF downloads and direct printing include individual and group outlines, both fence edges, post profiles and pilot holes as dashed reference lines. Use the same offset loops as the editor. Keep through-cuts solid. SVG and DXF cutting contours remain unchanged.

## Bottom screw clearances
Through cuts retain 3.9 mm clearance radius around each bottom screw (3.4 mm countersink plus 0.5 mm). Raised fences, posts and internal outlines clear the 2.25 mm boss plus 0.5 mm. Pockets also clear the 45° cone at their actual depth. The Bottom editor shows the internal limit when a guide is selected, while retaining the countersink ring as a reference.

## Editing a cutout in a group
Click once to select the group and again on a cutout to edit it individually. Escape or Select group restores the full selection. Dragging a selected group stays rigid. A copied member excludes the shared outline. Deleting the owner transfers the shared outline to a sibling while at least two members remain. Prevent deleting the penultimate member when that would orphan a shared outline.

## Bottom mirror view
Mirror switches Bottom from exterior to inside view by reversing left and right. Visible X runs from the left of the actual plate and Y is unchanged. Store the view preference locally, independent of project data and undo. PDF downloads and direct print follow the view and label the inside orientation. Standard SVG/DXF, package, assembly and MCP coordinates stay unchanged.

## Standalone internal features
Use kind `internal` for an independent object on any face. Reuse guide geometry, with a required absolute distance from the outside face, and skip the opening operation. The default adds 2 mm of material. Equal distance and wall thickness leave a flat surface. Smaller distances recess it. Keep attached guides and group outlines unchanged for this trial. Retain the same outline overlap and hardware checks. Copying across faces retains the absolute distance.

## Registration — 2026-12-15
Use visible bounds of nominal openings or standalone internal features, including rotation and view reflection. Attached guides do not change the bounds. Store optional registration on each shape and one independent choice per group. Ungrouped multi-selection retains center-preserving batch sizing. Rotation around registration is deferred.
