# Case Builder

**Available at [https://joshjacobson.net/casebuilder](https://joshjacobson.net/casebuilder)**

Design an electronics enclosure in your browser, print a full-size paper template to check component fit, then export the parts for 3D printing or CNC machining. The editor saves locally and works without an account.

A new enclosure starts at 180 × 110 mm with a 50 mm rear height, 3 mm walls and a 3 mm recessed bottom plate. The **10° total angle** splits evenly between the top and bottom faces (+5° and −5°). End caps can be wood or plastic.

## Design a case

1. Click the pencil field beside **Case Builder** to name the project. Set the width, depth, rear height and total angle in **Enclosure**. The minimum rear height updates with the profile and angle.
2. Choose **Top**, **Back**, **Front** or **Bottom**. Add a circle, rectangle or library component. The built-in presets include USB-C, an internally mounted male DB-25, a 60 mm travel fader, a 12 mm button, a joystick, a 128×32 OLED and a 20k potentiometer. Check the dimensions against your hardware.
3. Drag a cutout into position or edit its coordinates. Numeric fields accept expressions such as `45-17.5`, `5x12` and `6+(17/2)`. Press Enter or Tab to keep the result. Arrow keys nudge the selection by 1 mm when the canvas has focus.
4. Check the shaded screw and support zones. Red outlines identify conflicts. Use the selection buttons in the warning to locate the affected parts. The assembly preview may omit conflicting features until you resolve them. Package export requires a valid design.
5. Open **Assembly** to rotate, zoom, explode the view or hide the enclosure, plate and end caps independently. Choose a plastic color and cap material. The outside cap edges can follow the enclosure profile or use an independent chamfer or fillet.
6. Use **Save project** to download a portable JSON file with all four layouts, component definitions and manufacturing settings. Restore it with **Open project**. Keep a backup before clearing browser storage.

### Edit multiple cutouts

- Shift-click or drag a selection box. Edit shared dimensions to resize several openings at once. Choose a corner or center beside X and Y to set registration. Numeric sizing holds that point fixed. Each object and group remembers its own choice, defaulting to bottom left. Attached guides are excluded. Rotation stays centered.
- **Alignment** aligns edges or centers to the first selection and distributes cutouts horizontally or vertically. Rotation uses the cutout center or the center of the group's cutout bounds. Offset fences and posts do not shift that center.
- **Pattern** previews rectangular or circular copies. Drag the original selection or the circular center cross, then choose **Apply** or **Cancel**. Applied copies are independent.
- Click a group, then click a member to edit just that cutout. For example, change one screw chamfer while keeping the shared fence. Press Escape or choose **Select group** to return to the group.
- Copy a selection, switch faces and paste with Ctrl+V or Command+V. The copy keeps its dimensions and starts centered on the destination face. Save reusable selections to the project library.

### Openings and internal features

Rectangles support sharp, chamfered or rounded corners. Opening edges can have an internal or external 45° chamfer or fillet. For circular openings, set the optional face diameter to limit the relief. A 3 mm through-hole with a 5 mm external chamfer mouth has a 1 mm deep bevel. The exporter cuts the bore and relief together to avoid overlapping faces in the STL.

Individual cutouts and groups can carry an internal outline, optional fence or screw posts. **Distance from face** measures inward from the outside surface. On a 3 mm wall, 1.6 mm creates a 1.4 mm recess and 4 mm adds a 1 mm platform. Fence walls may overlap, but component insertion outlines must stay clear of each other.

Use **Internal feature** (the block icon beside Circle) to add a pad, pocket or screw post without a through-hole. It starts as a 10 × 10 mm rectangle raised 2 mm above the inside surface. Edit the outline and **Distance from face** in the selection panel. Enable **Internal fence** to add a rim. The dashed blue profile appears in the editor and as a dashed reference on paper. The feature is modeled in the corresponding STL and omitted from SVG and DXF cutting contours.

### Test fit on paper

**Bottom** opens in the exterior underside view. Choose **Mirror** to lay out the plate from inside the enclosure. X starts at the visible left edge and increases to the right. Y stays unchanged. The browser remembers the view. Only the editor, PDF and direct print follow the mirror setting. Assembly, saved geometry, SVG/DXF and manufacturing files keep their original orientation.

In a face editor, choose **Export → PDF** or **Export → Print**. Ctrl+P and Command+P also print the active face. Templates show solid through-cuts and dashed outlines for fences, posts, pilots and bottom screw countersinks. Large layouts tile across Letter or A4 sheets with 10 mm overlap.

**Print at actual size (100%)** with fit-to-page disabled. Measure the 50 mm reference before testing parts. The face toolbar also exports SVG and DXF cutting contours.

## Manufacturing package

Review **Manufacturing**, then use **Export package** in the header. The ZIP and its enclosing folder use the project name with spaces replaced by underscores and invalid filename characters removed.

| Location | Contents |
| --- | --- |
| Project folder | `project.json` and `README.txt` with setup details |
| `2d/` | SVG and DXF layouts for all four faces |
| `stl/` | `enclosure.stl`, `bottom-plate.stl`, `end-cap-left.stl` and `end-cap-right.stl` |
| `gcode/` | `end-cap.nc` and, when needed, `end-cap-chamfer.nc` |

The enclosure exports top-down for a 250 × 250 × 250 mm print envelope. Bottom plate countersinks face up. Internal fences or posts can lift the plate off the bed, so review orientation and supports in your slicer. The plate has four or six screw positions. Through-cuts clear the countersink mouth, raised features clear the inner boss, and pockets clear the cone at their depth.

Both cap STLs and CNC files are included regardless of appearance. End-cap holes support configurable clearance diameters and either cylindrical recesses or countersinks. For a two-file CNC setup, run the V-bit chamfer file first, then the flat end mill file. Keep the stock and XY origin fixed and re-probe Z after the tool change. The CNC program handles one cap per setup with tape workholding. Filleted outside edges are available in the printed caps only. Review the setup sheet and simulate the toolpaths before machining.

## SpaceMouse (optional)

For a site with SpaceMouse support installed, download and start the [3DxWare driver](https://3dconnexion.com/us/drivers/). In **Assembly**, click **Connect SpaceMouse**. Allow local-network access if the browser prompts you. Hover over the button for connection status. Navigation pauses when Assembly is hidden or the window loses focus. Click again to disconnect.

### Enable SpaceMouse in a local checkout

The public repository includes the Case Builder integration and excludes the proprietary SDK. You can build and use the editor with a mouse or trackpad without installing the SDK.

1. Join or sign in to the [3Dconnexion Software Developer Program](https://3dconnexion.com/us/software-developer-program/). Download the 3DxWare SDK with 3DconnexionJS and review its license. This integration was tested with SDK 4.0.6 r22071.
2. Find the processed ES module named `3dconnexion.module.min.js` in the SDK. From the repository root, replace the example source path below with its location.

   ```sh
   mkdir -p public/vendor/3dconnexion
   cp "/path/to/3dconnexion.module.min.js" public/vendor/3dconnexion/
   ```

3. Keep the applicable SDK license and accompanying notices alongside the module. Git ignores this directory. Start or restart `pnpm dev`, then connect in **Assembly** using the driver above.

**Before publishing a build**, check the [redistribution notes](#license-and-redistribution). Files in `public/` are copied to `dist/` even when Git ignores them. For an SDK-free build, run `pnpm build` from a clean checkout without the optional module.

## LLM-assisted design

Connect a Streamable HTTP MCP client to [the Case Builder MCP endpoint](https://joshjacobson.net/casebuilder/mcp). The stateless server can edit portable projects, place components, validate geometry, preview layouts and export a manufacturing ZIP. It cannot read your browser's local projects. Pass the project JSON with each request and use **Open project** to inspect the result. See [MCP workflow and limits](references/mcp.md).

## Development

Use Node.js 24 and pnpm to match CI.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local editor](http://127.0.0.1:5173/) in a browser with WebAssembly and WebGL for the assembly preview.

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm security:all
```

The browser and MCP server share the project model, validation, Manifold geometry, CAM and package exports. One Cloudflare Worker serves the site and MCP endpoint. Deployments are manual and require authenticated Snyk dependency and code scans. Keep the account ID and credentials out of Git. See [design decisions](references/decisions.md), [reference images](references/images/) and [security exceptions](references/security-exceptions.md).

## License and redistribution

Original Case Builder code is licensed under the [Apache License 2.0](LICENSE). Third-party software retains its own terms. The project license does not grant rights to third-party reference images.

**Check the SpaceMouse SDK terms before redistributing.** The processed 3DconnexionJS module is separately licensed. The SDK agreement supplied with the tested version restricts distribution to web applications designed to operate exclusively with 3Dconnexion products. Case Builder also works without a SpaceMouse. Confirm permission with 3Dconnexion before redistributing the module with a general-purpose build, or omit the module. Keep the vendor attribution, license and bundled dependency notices with any permitted distribution.

3D input device development tools and related technology are provided under license from 3Dconnexion. © 3Dconnexion 1992 - 2025. All rights reserved.

Include the [third-party notices](public/THIRD-PARTY-NOTICES.txt) with redistributed builds. They cover the browser and Worker packages, including Three.js, Manifold, fflate and the MCP SDK. Review the inventory after dependency changes. The browser loads fonts from Google Fonts. Review their individual licenses before bundling font files.

If you redistribute a full installation, review the platform-specific packages separately. For example, the macOS ARM installation includes `@img/sharp-libvips-darwin-arm64` (LGPL-3.0-or-later) and its bundled libraries. The current browser and Worker builds do not include that binary. Run `pnpm licenses list --prod` to inspect the production dependency tree on your platform.
