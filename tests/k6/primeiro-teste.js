
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  vus: 1,
  iterations: 1,
};

const url =
  'https://bitstorage-kmeans-api-grupo-hne4ckahhqbmcdcn.brazilsouth-01.azurewebsites.net/api/analisar-doacoes';

const doacoes = [
  {
    nome: 'Arroz QA',
    categoria: 'Grãos e cereais',
    categoriaGeral: 'Alimentos',
    quantidade: 10,
    unidade: 'kg',
    origem: 'Doação',
    doadorId: 'qa-001',
    nomeDoador: 'Doador Fictício A',
    dataEntrada: '2026-10-10',
  },
  {
    nome: 'Sabonete QA',
    categoria: 'Higiene pessoal',
    categoriaGeral: 'Higiene',
    quantidade: 20,
    unidade: 'unidades',
    origem: 'Doação',
    doadorId: 'qa-002',
    nomeDoador: 'Doador Fictício B',
    dataEntrada: '2026-10-11',
  },
  {
    nome: 'Detergente QA',
    categoria: 'Limpeza',
    categoriaGeral: 'Limpeza',
    quantidade: 15,
    unidade: 'unidades',
    origem: 'Doação',
    doadorId: 'qa-003',
    nomeDoador: 'Doador Fictício C',
    dataEntrada: '2026-10-12',
  },
];

export default function () {
  const resposta = http.post(
    url,
    JSON.stringify(doacoes),
    {
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: '60s',
    }
  );

  check(resposta, {
    'API retorna HTTP 200': (r) => r.status === 200,
    'JSON contem clusters': (r) => {
      try {
        return Array.isArray(r.json('clusters'));
      } catch {
        return false;
      }
    },
  });

  console.log('Status HTTP:', resposta.status);
  console.log('Tempo de resposta:', resposta.timings.duration, 'ms');
}
