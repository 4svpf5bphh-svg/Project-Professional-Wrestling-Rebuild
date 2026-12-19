import bpy, json

s = bpy.context.scene
images = [i for i in bpy.data.images if i.source == "FILE" and i.type == "IMAGE"]
missing = [i.name for i in images if not i.packed_file]
print(
    "CHECK",
    json.dumps(
        dict(
            file=bpy.data.filepath.split("/")[-1],
            images=len(images),
            missing=missing,
            cameras=[o.name for o in s.objects if o.type == "CAMERA"],
            fans=sum(
                o.type == "MESH" and o.data.name.startswith("Fan ") for o in s.objects
            ),
            production=s.render.engine,
            timeline=s.frame_end,
        )
    ),
)
assert not missing and len(images) >= 12
assert len(s.objects) > 10000
assert all(
    bpy.data.objects[n].type == "CAMERA"
    for n in ("Main", "Grid", "House", "Hard", "Floor", "Walkout", "Detail")
)
if s.frame_end == 64:
    for i in (1, 32, 33, 64):
        s.frame_set(i)
        print("CAMERA", i, s.camera.name, [round(c, 2) for c in s.camera.location])
        assert s.camera.name == ("Sweep" if i <= 32 else "Dolly")
