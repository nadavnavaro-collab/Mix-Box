import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from '../app/configure-app';
import { CategoriesController } from './categories.controller';
import { CatalogService } from './catalog.service';
import { ProductsController } from './products.controller';

/** HTTP tests of the catalog controllers with the service mocked. */
describe('catalog controllers', () => {
  let app: NestExpressApplication;
  const page = {
    data: [{ urlName: 'bamba' }],
    meta: { page: 1, limit: 24, total: 1 },
  };
  const catalog = {
    listCategories: jest.fn().mockResolvedValue([{ urlName: 'snacks' }]),
    listProducts: jest.fn().mockResolvedValue(page),
    getProduct: jest.fn(),
    listSimilar: jest.fn().mockResolvedValue([{ urlName: 'tonic-water' }]),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CategoriesController, ProductsController],
      providers: [{ provide: CatalogService, useValue: catalog }],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  it('marks catalog responses private, since they depend on the age cookie', async () => {
    const res = await request(app.getHttpServer())
      .get('/categories')
      .expect(200);
    expect(res.headers['cache-control']).toBe('private');
  });

  it('GET /categories returns the categories', async () => {
    const res = await request(app.getHttpServer())
      .get('/categories')
      .expect(200);
    expect(res.body).toEqual([{ urlName: 'snacks' }]);
    expect(catalog.listCategories).toHaveBeenCalledWith({ age: 'unknown' });
  });

  it('passes an adult viewer after a "yes" (the 18+ cookie)', async () => {
    await request(app.getHttpServer())
      .get('/categories')
      .set('Cookie', 'mixbox_age=1')
      .expect(200);
    expect(catalog.listCategories).toHaveBeenCalledWith({ age: 'adult' });
  });

  it('GET /products passes the typed query and returns the page envelope', async () => {
    const res = await request(app.getHttpServer())
      .get(
        '/products?filters[category]=snacks&filters[subcategory]=salty-snacks&pagination[page]=2&pagination[limit]=10',
      )
      .expect(200);
    expect(catalog.listProducts).toHaveBeenCalledWith(
      { age: 'unknown' },
      {
        filters: { category: 'snacks', subcategory: 'salty-snacks' },
        pagination: { page: 2, limit: 10 },
      },
    );
    expect(res.body).toEqual(page);
  });

  it.each([
    ['a malformed filter', '/products?filters[category]=Snacks!'],
    ['an unknown filter', '/products?filters[categry]=snacks'],
    ['an unknown part', '/products?category=snacks'],
    ['a page below 1', '/products?pagination[page]=0'],
    ['a limit above 100', '/products?pagination[limit]=101'],
    ['a search over 60 characters', `/products?search=${'א'.repeat(61)}`],
    ['an unknown sort', '/products?sort=cheapest'],
    [
      'an in-stock value that is not true/false/1/0',
      '/products?filters[inStock]=yes',
    ],
  ])('GET /products rejects %s with 400', async (_, url) => {
    await request(app.getHttpServer()).get(encodeURI(url)).expect(400);
    expect(catalog.listProducts).not.toHaveBeenCalled();
  });

  it('GET /products passes the search trimmed, the sort and in-stock as a boolean', async () => {
    await request(app.getHttpServer())
      .get(
        encodeURI('/products?search=  קולה &sort=priceAsc&filters[inStock]=1'),
      )
      .expect(200);
    expect(catalog.listProducts).toHaveBeenCalledWith(
      { age: 'unknown' },
      { search: 'קולה', sort: 'priceAsc', filters: { inStock: true } },
    );
  });

  it('GET /products reads a blank search as none', async () => {
    await request(app.getHttpServer())
      .get('/products?search=%20%20')
      .expect(200);
    expect(catalog.listProducts).toHaveBeenCalledWith({ age: 'unknown' }, {});
  });

  it('GET /products/:urlName returns the product', async () => {
    catalog.getProduct.mockResolvedValue({ urlName: 'bamba' });
    await request(app.getHttpServer()).get('/products/bamba').expect(200);
    expect(catalog.getProduct).toHaveBeenCalledWith(
      { age: 'unknown' },
      'bamba',
    );
  });

  it('GET /products/:urlName rejects a malformed url name with 400', async () => {
    await request(app.getHttpServer()).get('/products/Bamba_1').expect(400);
    expect(catalog.getProduct).not.toHaveBeenCalled();
  });

  it('GET /products/:urlName/similar returns the similar products', async () => {
    const res = await request(app.getHttpServer())
      .get('/products/cola/similar')
      .expect(200);
    expect(res.body).toEqual([{ urlName: 'tonic-water' }]);
    expect(catalog.listSimilar).toHaveBeenCalledWith(
      { age: 'unknown' },
      'cola',
    );
  });

  it('GET /products/:urlName returns 404 for a hidden or unknown product', async () => {
    catalog.getProduct.mockRejectedValue(new NotFoundException());
    await request(app.getHttpServer()).get('/products/vodka').expect(404);
  });
});
