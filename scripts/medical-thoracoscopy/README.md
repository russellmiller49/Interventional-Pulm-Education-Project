# Medical thoracoscopy

`build.sh` rebuilds everything in `public/medical-thoracoscopy/v1/` except `cover.webp`. It takes a
few minutes and needs `numpy`, `scipy`, `scikit-image` and `Pillow`.

- `chest_shapes.py`: the right chest as signed distance fields: ribs, vessels, diaphragm,
  mediastinum and the lung, fallen and expanded. Every shape is drawn from measurements in the text;
  no patient scan is used.
- `build_chest.py`: `space` makes the meshes the scope sees, the distance fields the scope collides
  with, and the sampled points that count the survey. `body` makes the chest seen from outside.
  `textures` paints the pleura.

Frame: millimeters, x toward the patient's left, y toward the head, z toward the front. The patient
lies on the left side, so gravity is +x.

`cover.webp` is a picture of lesson 1 with the labels hidden.

The files whose names contain `wolf-preview` or `device-explorer` belong to the earlier manufacturer
preview and share nothing with the simulator.
