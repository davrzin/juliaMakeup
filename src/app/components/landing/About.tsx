import { Award, Heart, Users, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';

export function About() {
  const features = [
    {
      icon: Award,
      title: 'Atendimento Personalizado',
      description: 'Cada maquiagem é pensada de forma única, respeitando seu estilo, ocasião e beleza natural.',
    },
    {
      icon: Heart,
      title: 'Experiência & Dedicação',
      description: 'Atendimento realizado com carinho, atenção aos detalhes e foco em proporcionar confiança e autoestima.',
    },
    {
      icon: Users,
      title: 'Beleza Sofisticada',
      description: 'Produções modernas e elegantes para eventos, formaturas, ensaios e momentos especiais.',
    },
    {
      icon: Sparkles,
      title: 'Técnicas Atualizadas',
      description: 'Sempre buscando novas tendências e aperfeiçoamentos para entregar resultados impecáveis.',
    },
  ];

  return (
    <section id="about" className="py-20 md:py-28 bg-white">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="grid lg:grid-cols-2 gap-14 lg:gap-20 items-center">

          {/* Left: Text content */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            {/* Section label */}
            <div className="flex items-center gap-3 mb-7">
              <div className="h-px w-8 bg-[#C9A84C]" />
              <span className="text-[#C9A84C] text-xs tracking-[0.2em] uppercase font-medium">Sobre mim</span>
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#2D1A1A] mb-7 leading-[1.1]">
              Paixão por{' '}
              <span className="italic text-[#9B4D6B]">realçar</span>
              <br />
              a beleza de cada mulher
            </h2>

            <p className="text-[#5C3A3A]/75 text-base sm:text-lg leading-relaxed mb-6 font-light">
              Sou Julia Roberta, maquiadora apaixonada pela arte de transformar beleza em autoestima.
              Meu objetivo é oferecer uma experiência leve, acolhedora e sofisticada, criando maquiagens 
              que valorizem a essência e personalidade de cada cliente.
            </p>

            <p className="text-[#5C3A3A]/75 text-base sm:text-lg leading-relaxed mb-12 font-light">
              Cada produção é feita com atenção aos detalhes, utilizando técnicas modernas e produtos de 
              qualidade para garantir um resultado elegante, duradouro e especial.
            </p>

            {/* Stats */}
            <div className="grid gap-3 max-w-md">
              {[
                'Glow natural e acabamento leve',
                'Alta durabilidade para eventos',
                'Resultado elegante e personalizado',
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#C9A84C] shrink-0" />
                  <span className="text-sm sm:text-base text-[#5C3A3A]/75 font-light">
                    {item}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right: Feature cards */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5"
          >
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="bg-[#FAF6F0] rounded-2xl p-5 sm:p-6 border border-[#E8D5C4]/70 hover:border-[#C9A84C]/40 hover:shadow-md transition-all duration-300"
              >
                <div className="w-11 h-11 bg-[#F9EBF0] rounded-xl flex items-center justify-center mb-5 transition-colors">
                  <feature.icon size={20} className="text-[#9B4D6B]" />
                </div>
                <h3 className="font-serif text-sm sm:text-base font-semibold text-[#2D1A1A] mb-2 leading-tight">
                  {feature.title}
                </h3>
                <p className="text-sm text-[#5C3A3A]/65 font-light leading-relaxed">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </motion.div>

        </div>
      </div>
    </section>
  );
}
