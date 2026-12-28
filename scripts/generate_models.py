"""Pre-generate an explicitly estimated, dimension-based GLB for each eligible car.

This is not photogrammetry. Every surface is marked generated; none is asserted to
have been reconstructed from a photograph. Original photos remain the evidence.
"""
import bpy
import json
import math
from pathlib import Path
import sqlite3
import sys

data = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
models = data / "models"
models.mkdir(exist_ok=True)
db = sqlite3.connect(data / "kce.sqlite", timeout=30)


def material(name, color, metallic=0, roughness=.35):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Metallic"].default_value = metallic
    p.inputs["Roughness"].default_value = roughness
    return m


def finish(obj, region, mat, bevel=0):
    obj.name = region
    obj["provenance"] = "generated_estimate"
    obj["regionId"] = region
    obj["photoVerified"] = False
    obj.data.materials.append(mat)
    if bevel:
        b = obj.modifiers.new("Soft edges", "BEVEL")
        b.width = bevel
        b.segments = 3
        obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj


def box(region, location, dimensions, mat, bevel=.035):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    o = bpy.context.object
    o.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, region, mat, bevel)


def loft(region, sections, mat, bevel=.035):
    # Each section is y, half-width at base, base-z, half-width at top, top-z.
    vertices = []
    for y, w, z, wt, zt in sections:
        vertices.extend([(-w,y,z),(w,y,z),(wt,y,zt),(-wt,y,zt)])
    faces = [(3,2,1,0)]
    for i in range(len(sections)-1):
        for k in range(4):
            a=i*4+k;b=i*4+(k+1)%4
            faces.append((a,b,b+4,a+4))
    n=(len(sections)-1)*4
    faces.append((n,n+1,n+2,n+3))
    mesh=bpy.data.meshes.new(region)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(region,mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    finish(obj,region,mat,bevel)
    obj.select_set(False)
    return obj


def make_model(v):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    dims=v.get("dimensions",{})
    L=max(3.2,min(5.8,dims.get("length",4.7)))
    W=max(1.5,min(2.25,dims.get("width",1.85)))
    H=max(1.25,min(2.15,dims.get("height",1.47)))
    van=v["body"]=="van";suv=v["body"]=="suv"
    value=v.get("paintHex","#8a8e90").lstrip("#")
    rgb=tuple((int(value[i:i+2],16)/255)**2.2 for i in (0,2,4))
    paint=material("Estimated body paint",rgb,.6,.28)
    glass=material("Generated glazing",(.022,.045,.06),.25,.2)
    rubber=material("Generated tyres",(.012,.015,.016),0,.8)
    alloy=material("Generated wheel design",(.5,.54,.56),.9,.22)
    dark=material("Generated trim",(.025,.03,.03),.15,.45)
    light=material("Generated lamps",(.78,.84,.82),.25,.2)
    red=material("Generated rear lamps",(.55,.015,.015),.25,.25)
    belt=H*(.59 if suv or van else .61)
    loft("body",[(-L*.49,W*.40,.34,W*.39,belt*.82),(-L*.37,W*.49,.32,W*.46,belt),(-L*.13,W*.5,.3,W*.47,belt*1.05),(L*.34,W*.49,.31,W*.46,belt),(L*.49,W*.40,.36,W*.39,belt*.9)],paint,.06)
    roof_front=-L*(.16 if van else .10)
    roof_back=L*(.34 if van else .27 if suv else .19)
    cabin_front=-L*(.34 if van else .25)
    cabin_back=L*(.40 if suv or van else .33)
    loft("windows",[(cabin_front,W*.43,belt,W*.32,belt+.06),(roof_front,W*.46,belt,W*.37,H*.97),(roof_back,W*.45,belt,W*.36,H*.98),(cabin_back,W*.42,belt,W*.35,belt+.08)],glass,.035)
    box("roof",(0,(roof_front+roof_back)/2,H*.985),(W*.72,roof_back-roof_front,.045),paint,.035)
    box("front",(0,-L*.481,belt*.57),(W*.81,.13,.34),paint,.07)
    box("rear",(0,L*.48,belt*.6),(W*.8,.12,.33),paint,.06)
    box("front",(0,-L*.492,belt*.65),(W*.49,.03,.17),dark,.025)
    for side in [-1,1]:
        box("front",(side*W*.32,-L*.482,belt*.92),(W*.22,.04,.115),light,.025)
        box("rear",(side*W*.32,L*.48,belt*.96),(W*.22,.04,.115),red,.025)
        box("body",(side*W*.505,-L*.12,belt*1.25),(.16,.26,.10),paint,.04)
        # Window pillars and handles are also estimated, never mapped to a photograph.
        box("windows",(side*W*.408,L*.07,(belt+H)*.5),(.045,.075,H-belt),paint,.01)
        for y in [-L*.07,L*.22]:
            box("body",(side*W*.477,y,belt*.94),(.025,.14,.022),alloy,.01)
        for y in [-L*.31,L*.30]:
            radius=.345 if not(suv or van) else .38
            center=(side*W*.47,y,radius)
            bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=16,location=center,rotation=(0,math.pi/2,0),major_radius=radius*.74,minor_radius=radius*.26)
            tire=finish(bpy.context.object,"wheels",rubber)
            for p in tire.data.polygons:p.use_smooth=True
            bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=radius*.68,depth=.13,location=(side*W*.51,y,radius),rotation=(0,math.pi/2,0))
            finish(bpy.context.object,"wheels",alloy,.015)
            for angle in range(0,360,60):
                a=math.radians(angle)
                spoke=box("wheels",(side*W*.55,y+math.sin(a)*radius*.28,radius+math.cos(a)*radius*.28),(.018,.05,radius*.55),dark,.006)
                spoke.rotation_euler[0]=-a
    box("underbody",(0,0,.27),(W*.77,L*.76,.08),dark,.025)
    regions=[
        {"id":"body","label":"regionBody","position":f'{W*.49:.3f} {belt*.8:.3f} 0m',"normal":"1 0 0"},
        {"id":"roof","label":"regionRoof","position":f'0 {H:.3f} {-roof_back*.4:.3f}',"normal":"0 1 0"},
        {"id":"windows","label":"regionWindows","position":f'{W*.40:.3f} {H*.82:.3f} 0','normal':'1 0 0'},
        {"id":"front","label":"regionFront","position":f'0 {belt*.7:.3f} {L*.5:.3f}',"normal":"0 0 1"},
        {"id":"rear","label":"regionRear","position":f'0 {belt*.7:.3f} {-L*.5:.3f}',"normal":"0 0 -1"},
        {"id":"wheels","label":"regionWheels","position":f'{W*.56:.3f} .35 {L*.31:.3f}',"normal":"1 0 0"},
        {"id":"underbody","label":"regionUnderbody","position":"0 .22 0","normal":"0 -1 0"},
    ]
    for region in regions:
        region["generated"]=True
        region["evidencePhotoIds"]=[]
    filename=f'{v["id"]}-{v["sourceVersion"]}.glb'
    path=models/filename
    bpy.ops.export_scene.gltf(filepath=str(path),export_format="GLB",export_extras=True,export_cameras=False,export_lights=False,export_apply=True)
    if path.read_bytes()[:4]!=b'glTF' or path.stat().st_size<1024:
        raise RuntimeError("Invalid GLB output")
    v["asset3d"]={"kind":"estimated","status":"READY","sourceVersion":v["sourceVersion"],"url":"/models/"+filename,"approvedBy":"","photosEligible":True,"generator":"dimension-template-v1","generatedRegions":regions,"allSurfacesGenerated":True,"photoCount":len(v["photos"])}
    db.execute("UPDATE vehicles SET data=? WHERE id=?",(json.dumps(v,ensure_ascii=False),v["id"]))
    db.commit()
    print("Prepared estimated model",v["id"],len(v["photos"]),flush=True)


for row in db.execute("SELECT data FROM vehicles").fetchall():
    vehicle=json.loads(row[0])
    if vehicle.get("demo") or not vehicle.get("available") or not vehicle.get("inspectionVerified"):
        continue
    photos=vehicle.get("photos",[])
    if len({p.get("digest") for p in photos if (data/"photos"/p["file"]).is_file()})<20:
        continue
    asset=vehicle.get("asset3d")
    if asset and asset.get("sourceVersion")==vehicle["sourceVersion"] and (models/Path(asset["url"]).name).is_file():
        continue
    make_model(vehicle)
db.close()
