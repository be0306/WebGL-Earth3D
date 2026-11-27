"use strict";

var canvas;
var gl;

var numTimesToSubdivide = 6;

var pointsArray = [];
var normalsArray = [];
var texCoordsArray = [];

var texWidth = 361;
var texHeight = 181;

var data = elevationData;

var near = -10;
var far = 10;
var radius = 1.5;

var theta = 0.0;

var left = -1.5;
var right = 1.5;
var ytop = 1.5;
var bottom = -1.5;

var modelViewMatrix, projectionMatrix;
var modelViewMatrixLoc, projectionMatrixLoc;

var eye;
var at = vec3(0.0, 0.0, 0.0);
var up = vec3(0.0, 1.0, 0.0);

var va = vec4(0.0, 0.0, -1.0, 1);
var vb = vec4(0.0, 0.942809, 0.333333, 1);
var vc = vec4(-0.816497, -0.471405, 0.333333, 1);
var vd = vec4(0.816497, -0.471405, 0.333333, 1);

var lightPosition = vec4(1.0, 1.0, 1.0, 0.0);
var lightAmbient = vec4(0.2, 0.2, 0.2, 1.0);
var lightDiffuse = vec4(1.0, 1.0, 1.0, 1.0);

var materialAmbient = vec4(1.0, 1.0, 1.0, 1.0);
var materialDiffuse = vec4(1.0, 1.0, 1.0, 1.0);

var ambientProduct = mult(lightAmbient, materialAmbient);
var diffuseProduct = mult(lightDiffuse, materialDiffuse);

var texture1, texture2;

function createBumpMap() {

    var normals = new Uint8Array(4 * texWidth * texHeight);

    var scale = 30.0 / 6371000.0;
    var step = Math.PI / 180.0;

    for (var i = 0; i < texHeight; i++) {
        for (var j = 0; j < texWidth; j++) {

            var nx = 0.0;
            var ny = 0.0;
            var nz = 1.0;

            if (i > 0 && i < 180) {

                var west = (j + 359) % 360;
                var east = (j + 1) % 360;
                var latitude = (i - 90) * step;

                nx = (data[i][west] - data[i][east])
                    * scale / (2.0 * step * Math.cos(latitude));

                ny = (data[i - 1][j] - data[i + 1][j])
                    * scale / (2.0 * step);
            }

            var n = normalize(vec3(nx, ny, nz));

            var index = 4 * (i * texWidth + j);

            normals[index] = 255 * (0.5 * n[0] + 0.5);
            normals[index + 1] = 255 * (0.5 * n[1] + 0.5);
            normals[index + 2] = 255 * (0.5 * n[2] + 0.5);
            normals[index + 3] = 255;
        }
    }

    return normals;
}

function getTexCoord(p) {
    var latitude = Math.asin(
        Math.max(-1.0, Math.min(1.0, p[2]))
    );
    var longitude = -Math.atan2(p[0], p[1]);

    var s = (longitude + Math.PI) / (2.0 * Math.PI);
    var t = (latitude + Math.PI / 2.0) / Math.PI;

    return vec2(s, t);
}

function triangle(a, b, c) {

    pointsArray.push(a);
    pointsArray.push(b);
    pointsArray.push(c);

    normalsArray.push(vec4(a[0], a[1], a[2], 0.0));
    normalsArray.push(vec4(b[0], b[1], b[2], 0.0));
    normalsArray.push(vec4(c[0], c[1], c[2], 0.0));

    var ta = getTexCoord(a);
    var tb = getTexCoord(b);
    var tc = getTexCoord(c);

    var minS = Math.min(ta[0], tb[0], tc[0]);
    var maxS = Math.max(ta[0], tb[0], tc[0]);

    if (maxS - minS > 0.5) {
        if (ta[0] < 0.5) ta[0] += 1.0;
        if (tb[0] < 0.5) tb[0] += 1.0;
        if (tc[0] < 0.5) tc[0] += 1.0;
    }

    
    texCoordsArray.push(ta);
    texCoordsArray.push(tb);
    texCoordsArray.push(tc);

}
function configureTexture(image1, image2) {

    texture1 = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture1);

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    gl.texImage2D(
        gl.TEXTURE_2D, 0, gl.RGBA,
        texWidth, texHeight, 0,
        gl.RGBA, gl.UNSIGNED_BYTE, image1
    );

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    texture2 = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture2);

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    gl.texImage2D(
        gl.TEXTURE_2D, 0, gl.RGB,
        gl.RGB, gl.UNSIGNED_BYTE, image2
    );

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}


function divideTriangle(a, b, c, count) {
    if (count > 0) {

        var ab = mix(a, b, 0.5);
        var ac = mix(a, c, 0.5);
        var bc = mix(b, c, 0.5);

        ab = normalize(ab, true);
        ac = normalize(ac, true);
        bc = normalize(bc, true);

        divideTriangle(a, ab, ac, count - 1);
        divideTriangle(ab, b, bc, count - 1);
        divideTriangle(bc, c, ac, count - 1);
        divideTriangle(ab, bc, ac, count - 1);
    }
    else {
        triangle(a, b, c);
    }
}


function tetrahedron(a, b, c, d, n) {
    divideTriangle(a, b, c, n);
    divideTriangle(d, c, b, n);
    divideTriangle(a, d, b, n);
    divideTriangle(a, c, d, n);
}

window.onload = function init()
{
    canvas = document.getElementById("gl-canvas");
    gl = WebGLUtils.setupWebGL(canvas);

    if (!gl) { alert("WebGL isn't available"); }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(1.0, 1.0, 1.0, 1.0);

    gl.enable(gl.DEPTH_TEST);

    var program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    tetrahedron(va, vb, vc, vd, numTimesToSubdivide);

    var nBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(normalsArray), gl.STATIC_DRAW);

    var vNormal = gl.getAttribLocation(program, "vNormal");
    gl.vertexAttribPointer(vNormal, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vNormal);

    var vBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(pointsArray), gl.STATIC_DRAW);

    var vPosition = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPosition, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    var tBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tBuffer);

    gl.bufferData(gl.ARRAY_BUFFER,
        flatten(texCoordsArray), gl.STATIC_DRAW);

    var vTexCoord = gl.getAttribLocation(program, "vTexCoord");

    gl.vertexAttribPointer(vTexCoord, 2, gl.FLOAT, false, 0, 0);

    gl.enableVertexAttribArray(vTexCoord);

    var normals = createBumpMap();

    modelViewMatrixLoc =
        gl.getUniformLocation(program, "modelViewMatrix");

    projectionMatrixLoc =
        gl.getUniformLocation(program, "projectionMatrix");


    gl.uniform4fv(gl.getUniformLocation(program,
        "ambientProduct"), flatten(ambientProduct));

    gl.uniform4fv(gl.getUniformLocation(program,
        "diffuseProduct"), flatten(diffuseProduct));

    gl.uniform4fv(gl.getUniformLocation(program,
        "lightPosition"), flatten(lightPosition));

    var image = document.getElementById("texImage");

    configureTexture(normals, image);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture1);
    gl.uniform1i(gl.getUniformLocation(program, "texMap0"), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture2);
    gl.uniform1i(gl.getUniformLocation(program, "texMap1"), 1);

    render();
}

function render() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

   
    theta += 0.5;

    
    eye = vec3(0.0, 0.0, radius);

    
    modelViewMatrix = lookAt(eye, at, up);

    modelViewMatrix = mult(modelViewMatrix, rotateX(60.0));
    modelViewMatrix = mult(modelViewMatrix, rotateZ(theta));

   
    projectionMatrix = ortho(
        left, right, bottom, ytop, near, far
    );

    
    gl.uniformMatrix4fv(
        modelViewMatrixLoc, false, flatten(modelViewMatrix)
    );

    gl.uniformMatrix4fv(
        projectionMatrixLoc, false, flatten(projectionMatrix)
    );

    
    gl.drawArrays(gl.TRIANGLES, 0, pointsArray.length);

    
    window.requestAnimFrame(render);
}   