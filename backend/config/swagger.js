const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Utkarsh Tripathi — Book & Product Catalog REST API',
      version: '1.0.0',
      description:
        'Complete RESTful API backend with GET, POST, PUT, PATCH, and DELETE endpoints, validation, and error handling. Built by Utkarsh Tripathi.',
      contact: {
        name: 'Utkarsh Tripathi',
        email: 'utkarsh@utkarshtripathi.dev'
      }
    },
    servers: [
      {
        url: '/',
        description: 'Active Express Server'
      }
    ],
    components: {
      schemas: {
        BookInput: {
          type: 'object',
          required: ['title', 'author', 'price'],
          properties: {
            title: { type: 'string', example: 'Full-Stack AI Systems' },
            author: { type: 'string', example: 'Utkarsh Tripathi' },
            isbn: { type: 'string', example: '978-1098150002' },
            category: { type: 'string', example: 'Artificial Intelligence' },
            price: { type: 'number', example: 39.99 },
            stock: { type: 'integer', example: 15 },
            publishedYear: { type: 'integer', example: 2026 },
            description: { type: 'string', example: 'Comprehensive engineering guide.' }
          }
        }
      }
    }
  },
  apis: [path.join(__dirname, '..', 'routes', 'bookRoutes.js')]
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
