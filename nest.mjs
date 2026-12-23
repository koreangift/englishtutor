import 'reflect-metadata';
import {examRoute} from './exam.mjs';
import { NestFactory } from '@nestjs/core';
import { Controller, Module, Get, Post, Delete, Req, Res, Inject, Injectable } from '@nestjs/common';
import legacy, { siteConfig, publicMaterials } from './server.mjs';

class LibraryService {
  configuration() { return siteConfig(); }
  list() { return publicMaterials(); }
}
Injectable()(LibraryService);

class SiteController {
  exam(req,res){return examRoute(req,res)}
  examConfig(req,res){return examRoute(req,res)}
  constructor(library) { this.library = library; }
  health() { return { status: 'ok', app: 'englishtutor' }; }
  config() { return this.library.configuration(); }
  materials() { return this.library.list(); }
  admin(req, res) { return legacy(req, res); }
  upload(req, res) { return legacy(req, res); }
  download(req, res) { return legacy(req, res); }
  remove(req, res) { return legacy(req, res); }
  page(req, res) { return legacy(req, res); }
}
Controller()(SiteController);
Inject(LibraryService)(SiteController, undefined, 0);

// Apply Nest decorators directly to keep the existing native ESM toolchain.
function route(method, path, name, raw = false) {
  const proto = SiteController.prototype;
  if (raw) {
    Req()(proto, name, 0);
    Res()(proto, name, 1);
  }
  method(path)(proto, name, Object.getOwnPropertyDescriptor(proto, name));
}
route(Get, 'api/health', 'health');
route(Get,'api/exam','examConfig',true);
route(Post,'api/exam','exam',true);
route(Get, 'api/config', 'config');
route(Get, 'api/materials', 'materials');
route(Get, 'api/admin/materials', 'admin', true);
route(Post, 'api/materials', 'upload', true);
route(Get, 'api/materials/:id/download', 'download', true);
route(Delete, 'api/materials/:id', 'remove', true);
route(Get, ['/', 'admin','admin.js','admin.css','index.html', 'library.html', 'privacy', 'copyright', 'terms',
  'account.js', 'studio.js', 'studio.css', 'paper.js', 'paper.css','archive.js','archive.css', 'style.css', 'app.js'], 'page', true);

class AppModule {}
Module({ controllers: [SiteController], providers: [LibraryService] })(AppModule);

export async function createApp() {
  const app = await NestFactory.create(AppModule, {
    logger: false, abortOnError: false, bodyParser: false
  });
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  await app.init();
  return app;
}
