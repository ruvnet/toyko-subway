# Shibuya map data

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived database in [city.json](../../dist/shibuya/city.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

The [source area](https://api.openstreetmap.org/api/0.6/map?bbox=139.69495,35.65495,139.70605,35.66405) was retrieved December 18, 2026. Running `python prepare.py` with Python 3.12 and Shapely 2.2.0 uses a cached query.osm if present or downloads current OpenStreetMap data otherwise. Upstream data changes over time. Keep the resulting city.json alongside the attribution. Do not publish the source XML with editor metadata.

* Input SHA256 is `8657dc76a3842d631697457bbc5a98fe701722319deb50f381b419504dc8e7b2`.
* Derived SHA256 is `12412115edfa7d7baa840ebf428ecb2ff8348d3a8b5a903261b9efbabfc5161f`.
* Origin is latitude 35.6595, longitude 139.7005. Coordinates are local WGS84 tangent plane metres, positive X east and Z south. Extent is 500 metres either side of the origin.
* Each entry in `b` gives height in metres followed by a flat array of X and Z values for a building exterior. All 1,647 exterior rings are simple, oriented counterclockwise in XZ and implicitly closed. 917 have a mapped height. 76 are estimated from levels at 3.65 metres each. 654 are estimated using floor area. The estimates are stylized.
* Each entry in `r` gives a rendering category and flat array of points for a polyline. The extract includes 748 pedestrian or cycle paths, 295 streets, 142 roads, 84 major roads, 50 railway lines and 4 waterways.
* Geometry is simplified. Courtyards, multipart relations, indoor paths, tunnels, detailed vertical separation and building parts may be omitted. The extract is intended for visualization and cannot establish safe walking routes.

## Landmark mesh and texture

Adapted from [Project PLATEAU, MLIT Japan, Shibuya 2025 LOD2](https://assets.cms.plateau.reearth.io/assets/16/b016d3-42ef-4428-ad99-d229310b39fd/13113_shibuya-ku_pref_2025_citygml_1_op_bldg_3dtiles_13113_shibuya-ku_lod2/tileset.json) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [PLATEAU reuse policy](https://www.mlit.go.jp/plateau/site-policy/). The mesh and texture are selected, reprojected into local coordinates, grounded individually, resampled and combined into one atlas. Source imagery may be older than the dataset edition. Other than the skip index table, the mesh and textures are independent of the map extract. The skip indices refer to the ODbL dataset above.

Run `python plateau.py` after creating city.json. Tested under Python 3.12 with DracoPy 2.2.0, Shapely 2.2.0, numpy 2.3.5, Pillow 13.0.0. Input tile digests are pinned in the script. A changed city.json requires rebuilding the corresponding mesh header.

* `crossing.bin` begins with a little endian unsigned 32 bit count, followed by that many unsigned 32 bit indices of entries to skip in city.json's b array. The remaining bytes hold little endian float32 triangle vertices, each with x, y, z, u, v. The initial export has 15 skipped entries and 6,021 textured triangles from 12 PLATEAU buildings.
* `crossing.webp` is a 2048 square atlas. Set sRGB, no vertical flip, unlit and double sided.
* Output SHA256 for mesh is `7bff28fd7fc57e5aabbfe55b7c4c933f4766a8b35faabfd1cd8c3c21d061fdb3`. Texture is `3f21b9cae70ea1c29889dce8be75462a7a29f07a366fddbfed483fbfa57899d5`.
